package com.svgplatform.modules.developer.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.developer.dto.*;
import com.svgplatform.modules.developer.entity.ApiKey;
import com.svgplatform.modules.developer.entity.ApiUsageLog;
import com.svgplatform.modules.developer.repository.ApiKeyMapper;
import com.svgplatform.modules.developer.repository.ApiUsageLogMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeanUtils;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class DeveloperApiKeyService {

    private final ApiKeyMapper apiKeyMapper;
    private final ApiUsageLogMapper apiUsageLogMapper;
    private final StringRedisTemplate redisTemplate;

    private static final String RATE_PREFIX = "vg:apikey:rate:";
    private static final String QUOTA_PREFIX = "vg:apikey:quota:";

    /**
     * 校验凭证及限流额度上下文
     */
    public record ConsumedContext(ApiKey apiKey, long remainingRate, long remainingQuota) {}

    /**
     * 获取当前用户的所有 API 密钥
     */
    public List<ApiKeyResponse> getMyKeys(Long userId) {
        List<ApiKey> list = apiKeyMapper.selectList(
                new LambdaQueryWrapper<ApiKey>()
                        .eq(ApiKey::getUserId, userId)
                        .orderByDesc(ApiKey::getId)
        );

        String today = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        return list.stream().map(key -> {
            ApiKeyResponse resp = new ApiKeyResponse();
            BeanUtils.copyProperties(key, resp);

            String quotaKey = QUOTA_PREFIX + key.getId() + ":" + today;
            String usedStr = redisTemplate.opsForValue().get(quotaKey);
            long used = usedStr != null ? Long.parseLong(usedStr) : 0L;
            resp.setRemainingDailyQuota((int) Math.max(0, key.getDailyQuota() - used));
            return resp;
        }).toList();
    }

    /**
     * 创建新的 API 密钥
     */
    @Transactional
    public ApiKeyResponse createKey(Long userId, CreateApiKeyRequest req) {
        // 每个用户最多创建 10 个 API Key
        Long count = apiKeyMapper.selectCount(
                new LambdaQueryWrapper<ApiKey>().eq(ApiKey::getUserId, userId)
        );
        if (count >= 10) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "最多只能创建 10 个 API 密钥");
        }

        ApiKey apiKey = new ApiKey();
        apiKey.setUserId(userId);
        apiKey.setName(req.getName().trim());
        apiKey.setAccessKey("vg_live_" + UUID.randomUUID().toString().replace("-", ""));

        int rateLimit = req.getRateLimitPerMin() != null ? req.getRateLimitPerMin() : 60;
        apiKey.setRateLimitPerMin(Math.clamp(rateLimit, 10, 300));

        int dailyQuota = req.getDailyQuota() != null ? req.getDailyQuota() : 1000;
        apiKey.setDailyQuota(Math.clamp(dailyQuota, 50, 20000));

        apiKey.setStatus("active");
        apiKey.setTotalCalls(0L);
        apiKey.setCreatedAt(LocalDateTime.now());
        apiKey.setUpdatedAt(LocalDateTime.now());

        apiKeyMapper.insert(apiKey);

        ApiKeyResponse resp = new ApiKeyResponse();
        BeanUtils.copyProperties(apiKey, resp);
        resp.setRemainingDailyQuota(apiKey.getDailyQuota());
        return resp;
    }

    /**
     * 吊销 API 密钥
     */
    public void revokeKey(Long userId, Long keyId) {
        ApiKey apiKey = apiKeyMapper.selectById(keyId);
        if (apiKey == null || !apiKey.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "API 密钥不存在");
        }

        apiKeyMapper.update(null,
                new LambdaUpdateWrapper<ApiKey>()
                        .eq(ApiKey::getId, keyId)
                        .set(ApiKey::getStatus, "revoked")
                        .set(ApiKey::getUpdatedAt, LocalDateTime.now())
        );
    }

    /**
     * 重新生成 API 密钥 AccessKey
     */
    public ApiKeyResponse regenerateKey(Long userId, Long keyId) {
        ApiKey apiKey = apiKeyMapper.selectById(keyId);
        if (apiKey == null || !apiKey.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "API 密钥不存在");
        }

        String newAccessKey = "vg_live_" + UUID.randomUUID().toString().replace("-", "");
        apiKey.setAccessKey(newAccessKey);
        apiKey.setStatus("active");
        apiKey.setUpdatedAt(LocalDateTime.now());
        apiKeyMapper.updateById(apiKey);

        ApiKeyResponse resp = new ApiKeyResponse();
        BeanUtils.copyProperties(apiKey, resp);
        return resp;
    }

    /**
     * 删除 API 密钥
     */
    public void deleteKey(Long userId, Long keyId) {
        ApiKey apiKey = apiKeyMapper.selectById(keyId);
        if (apiKey == null || !apiKey.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "API 密钥不存在");
        }
        apiKeyMapper.deleteById(keyId);
    }

    /**
     * 核心鉴权、滑动窗口限流与每日配额消费检查
     */
    public ConsumedContext validateAndConsume(String rawApiKey, String endpoint, String method, String clientIp) {
        String cleanKey = rawApiKey;
        if (cleanKey.startsWith("Bearer ")) {
            cleanKey = cleanKey.substring(7).trim();
        }

        if (!StringUtils.hasText(cleanKey)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "缺少 API Key，请在请求头设置 X-API-Key 或 Authorization: Bearer <key>");
        }

        ApiKey apiKey = apiKeyMapper.selectOne(
                new LambdaQueryWrapper<ApiKey>().eq(ApiKey::getAccessKey, cleanKey)
        );

        if (apiKey == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "无效的 API Key");
        }

        if ("revoked".equalsIgnoreCase(apiKey.getStatus())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "该 API Key 已被吊销，请重新生成或创建新密钥");
        }

        if ("disabled".equalsIgnoreCase(apiKey.getStatus())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "该 API Key 已被管理员禁用");
        }

        // 1. 每分钟固定窗口限流
        long currentMinute = System.currentTimeMillis() / 60000;
        String rateKey = RATE_PREFIX + apiKey.getId() + ":" + currentMinute;
        Long currentRate = redisTemplate.opsForValue().increment(rateKey);
        if (currentRate != null && currentRate == 1) {
            redisTemplate.expire(rateKey, Duration.ofSeconds(65));
        }

        if (currentRate != null && currentRate > apiKey.getRateLimitPerMin()) {
            recordUsageAsync(apiKey.getId(), apiKey.getUserId(), endpoint, method, 429, 0, clientIp);
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS,
                    "接口并发超出限制 (限额: " + apiKey.getRateLimitPerMin() + " 次/分钟)，请稍后重试");
        }

        // 2. 每日额度扣减
        String today = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        String quotaKey = QUOTA_PREFIX + apiKey.getId() + ":" + today;
        Long currentQuota = redisTemplate.opsForValue().increment(quotaKey);
        if (currentQuota != null && currentQuota == 1) {
            redisTemplate.expire(quotaKey, Duration.ofDays(2));
        }

        if (currentQuota != null && currentQuota > apiKey.getDailyQuota()) {
            recordUsageAsync(apiKey.getId(), apiKey.getUserId(), endpoint, method, 403, 0, clientIp);
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "API 每日调用配额已用尽 (上限: " + apiKey.getDailyQuota() + " 次/天)，请明天再试或升级配额");
        }

        long remainingRate = Math.max(0, apiKey.getRateLimitPerMin() - (currentRate != null ? currentRate : 0));
        long remainingQuota = Math.max(0, apiKey.getDailyQuota() - (currentQuota != null ? currentQuota : 0));

        return new ConsumedContext(apiKey, remainingRate, remainingQuota);
    }

    /**
     * 异步记录调用日志与更新累计计数
     */
    public void recordUsageAsync(Long apiKeyId, Long userId, String endpoint, String method,
                                 int statusCode, long processTimeMs, String clientIp) {
        CompletableFuture.runAsync(() -> {
            try {
                apiKeyMapper.incrementCallCount(apiKeyId, LocalDateTime.now(), clientIp);

                ApiUsageLog logEntity = new ApiUsageLog();
                logEntity.setApiKeyId(apiKeyId);
                logEntity.setUserId(userId);
                logEntity.setEndpoint(endpoint);
                logEntity.setMethod(method);
                logEntity.setStatusCode(statusCode);
                logEntity.setProcessTimeMs(processTimeMs);
                logEntity.setClientIp(clientIp);
                logEntity.setCreatedAt(LocalDateTime.now());
                apiUsageLogMapper.insert(logEntity);
            } catch (Exception e) {
                log.warn("记录 API 调用明细失败: {}", e.getMessage());
            }
        });
    }

    /**
     * 获取开发者整体统计仪表盘
     */
    public DeveloperStatsResponse getStats(Long userId) {
        List<ApiKey> myKeys = apiKeyMapper.selectList(
                new LambdaQueryWrapper<ApiKey>().eq(ApiKey::getUserId, userId)
        );

        long totalCalls = myKeys.stream().mapToLong(k -> k.getTotalCalls() != null ? k.getTotalCalls() : 0).sum();

        String today = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        long todayCalls = 0;
        long todayRemainingQuota = 0;

        for (ApiKey k : myKeys) {
            String quotaKey = QUOTA_PREFIX + k.getId() + ":" + today;
            String usedStr = redisTemplate.opsForValue().get(quotaKey);
            long used = usedStr != null ? Long.parseLong(usedStr) : 0L;
            todayCalls += used;
            todayRemainingQuota += Math.max(0, k.getDailyQuota() - used);
        }

        // 查询最近 20 条日志
        List<ApiUsageLog> logs = apiUsageLogMapper.selectList(
                new LambdaQueryWrapper<ApiUsageLog>()
                        .eq(ApiUsageLog::getUserId, userId)
                        .orderByDesc(ApiUsageLog::getId)
                        .last("LIMIT 20")
        );

        Map<Long, String> keyNames = new HashMap<>();
        for (ApiKey k : myKeys) {
            keyNames.put(k.getId(), k.getName());
        }

        List<ApiUsageLogResponse> logResponses = logs.stream().map(l -> {
            ApiUsageLogResponse r = new ApiUsageLogResponse();
            BeanUtils.copyProperties(l, r);
            r.setKeyName(keyNames.getOrDefault(l.getApiKeyId(), "已删除Key"));
            return r;
        }).toList();

        long successCount = logs.stream().filter(l -> l.getStatusCode() != null && l.getStatusCode() < 400).count();
        double successRate = logs.isEmpty() ? 100.0 : (successCount * 100.0 / logs.size());
        long avgTime = logs.isEmpty() ? 0 : (long) logs.stream().mapToLong(l -> l.getProcessTimeMs() != null ? l.getProcessTimeMs() : 0).average().orElse(0);

        DeveloperStatsResponse stats = new DeveloperStatsResponse();
        stats.setActiveKeyCount((int) myKeys.stream().filter(k -> "active".equalsIgnoreCase(k.getStatus())).count());
        stats.setTotalCalls(totalCalls);
        stats.setTodayCalls(todayCalls);
        stats.setTodayRemainingQuota(todayRemainingQuota);
        stats.setSuccessRate(Math.round(successRate * 10.0) / 10.0);
        stats.setAvgProcessTimeMs(avgTime);
        stats.setRecentLogs(logResponses);
        return stats;
    }

    /**
     * 分页查询调用日志
     */
    public PageResponse<ApiUsageLogResponse> getLogs(Long userId, int page, int size) {
        com.baomidou.mybatisplus.extension.plugins.pagination.Page<ApiUsageLog> mpPage =
                new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(page, size);

        apiUsageLogMapper.selectPage(mpPage,
                new LambdaQueryWrapper<ApiUsageLog>()
                        .eq(ApiUsageLog::getUserId, userId)
                        .orderByDesc(ApiUsageLog::getId)
        );

        List<ApiKey> myKeys = apiKeyMapper.selectList(
                new LambdaQueryWrapper<ApiKey>().eq(ApiKey::getUserId, userId)
        );
        Map<Long, String> keyNames = new HashMap<>();
        for (ApiKey k : myKeys) {
            keyNames.put(k.getId(), k.getName());
        }

        List<ApiUsageLogResponse> records = mpPage.getRecords().stream().map(l -> {
            ApiUsageLogResponse r = new ApiUsageLogResponse();
            BeanUtils.copyProperties(l, r);
            r.setKeyName(keyNames.getOrDefault(l.getApiKeyId(), "已删除Key"));
            return r;
        }).toList();

        return PageResponse.of(records, mpPage.getTotal(), page, size);
    }
}
