package com.svgplatform.modules.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.AdminAuditLogResponse;
import com.svgplatform.modules.admin.dto.AdminAuditStatsResponse;
import com.svgplatform.modules.admin.entity.AdminAuditLog;
import com.svgplatform.modules.admin.repository.AdminAuditLogMapper;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import com.svgplatform.security.SecurityUtils;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 管理员 - 操作审计日志服务。
 * <p>
 * 负责记录管理员对用户、作品、评论、举报、敏感词、标签、公告及系统维护的全量治理动作，
 * 并提供多维筛选查询与统计概览。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminAuditLogService {

    private final AdminAuditLogMapper auditLogMapper;
    private final UserMapper userMapper;

    private static final List<String> HIGH_RISK_ACTIONS = List.of(
            "USER_BAN", "USER_DELETE",
            "POST_HIDE", "POST_DELETE",
            "COMMENT_HIDE", "COMMENT_DELETE",
            "REPORT_RESOLVE_HIDE", "REPORT_RESOLVE_DELETE",
            "SENSITIVE_DELETE", "TAG_DELETE"
    );

    private static final List<String> MODULES = List.of(
            "USER", "POST", "COMMENT", "REPORT", "SENSITIVE", "TAG", "ANNOUNCEMENT", "SYSTEM"
    );

    /**
     * 记录一条管理员操作审计日志（异常安全，绝不阻断主业务事务）。
     *
     * @param module      所属模块（USER / POST / COMMENT / REPORT / SENSITIVE / TAG / ANNOUNCEMENT / SYSTEM）
     * @param action      动作标识（如 USER_BAN, POST_DELETE, REPORT_RESOLVE_HIDE 等）
     * @param targetType  操作对象类型（如 USER, POST, COMMENT, REPORT, SENSITIVE_WORD, TAG, ANNOUNCEMENT, FILE）
     * @param targetId    操作对象ID（可为 null）
     * @param targetLabel 操作对象可读摘要
     * @param detail      操作详情或变更描述
     */
    public void record(
            String module,
            String action,
            String targetType,
            Long targetId,
            String targetLabel,
            String detail
    ) {
        try {
            Long adminId = 1L;
            String adminUsername = "admin";
            try {
                adminId = SecurityUtils.currentUserId();
                User adminUser = userMapper.selectById(adminId);
                if (adminUser != null && adminUser.getUsername() != null && !adminUser.getUsername().isBlank()) {
                    adminUsername = adminUser.getUsername();
                }
            } catch (Exception ignored) {
                // 非请求线程或未登录上下文时使用默认管理员标识
            }

            AdminAuditLog entry = new AdminAuditLog();
            entry.setAdminId(adminId);
            entry.setAdminUsername(adminUsername);
            entry.setModule(module != null ? module.toUpperCase(Locale.ROOT) : "SYSTEM");
            entry.setAction(action != null ? action.toUpperCase(Locale.ROOT) : "UNKNOWN");
            entry.setTargetType(targetType);
            entry.setTargetId(targetId);
            entry.setTargetLabel(truncate(targetLabel, 250));
            entry.setDetail(truncate(detail, 980));
            entry.setIpAddress(resolveClientIp());
            entry.setCreatedAt(LocalDateTime.now());

            auditLogMapper.insert(entry);
        } catch (Exception e) {
            log.warn("[审计日志] 记录管理员操作失败 (module={}, action={}): {}", module, action, e.getMessage());
        }
    }

    /**
     * 分页查询管理员操作审计日志。
     */
    public PageResponse<AdminAuditLogResponse> list(
            String module,
            String action,
            String keyword,
            int page,
            int size
    ) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), 100);

        LambdaQueryWrapper<AdminAuditLog> qw = new LambdaQueryWrapper<>();
        if (module != null && !module.isBlank() && !"all".equalsIgnoreCase(module.trim())) {
            qw.eq(AdminAuditLog::getModule, module.trim().toUpperCase(Locale.ROOT));
        }
        if (action != null && !action.isBlank() && !"all".equalsIgnoreCase(action.trim())) {
            if ("HIGH_RISK".equalsIgnoreCase(action.trim())) {
                qw.in(AdminAuditLog::getAction, HIGH_RISK_ACTIONS);
            } else {
                qw.eq(AdminAuditLog::getAction, action.trim().toUpperCase(Locale.ROOT));
            }
        }
        if (keyword != null && !keyword.isBlank()) {
            String kw = keyword.trim();
            qw.and(w -> w.like(AdminAuditLog::getTargetLabel, kw)
                    .or().like(AdminAuditLog::getDetail, kw)
                    .or().like(AdminAuditLog::getAdminUsername, kw)
                    .or().like(AdminAuditLog::getIpAddress, kw));
        }
        qw.orderByDesc(AdminAuditLog::getCreatedAt).orderByDesc(AdminAuditLog::getId);

        Page<AdminAuditLog> pager = new Page<>(p, s);
        Page<AdminAuditLog> result = auditLogMapper.selectPage(pager, qw);

        List<AdminAuditLog> records = result.getRecords();
        if (records.isEmpty()) {
            return PageResponse.of(List.of(), 0, p, s);
        }

        Set<Long> adminIds = records.stream()
                .map(AdminAuditLog::getAdminId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, User> adminMap = adminIds.isEmpty()
                ? Collections.emptyMap()
                : userMapper.selectBatchIds(adminIds).stream()
                        .collect(Collectors.toMap(User::getId, u -> u));

        List<AdminAuditLogResponse> items = records.stream().map(logItem -> {
            AdminAuditLogResponse dto = new AdminAuditLogResponse();
            dto.setId(logItem.getId());
            dto.setAdminId(logItem.getAdminId());
            dto.setAdminUsername(logItem.getAdminUsername());
            User admin = adminMap.get(logItem.getAdminId());
            if (admin != null) {
                if (admin.getUsername() != null && !admin.getUsername().isBlank()) {
                    dto.setAdminUsername(admin.getUsername());
                }
                dto.setAdminAvatar(admin.getAvatarUrl());
            }
            dto.setModule(logItem.getModule());
            dto.setAction(logItem.getAction());
            dto.setTargetType(logItem.getTargetType());
            dto.setTargetId(logItem.getTargetId());
            dto.setTargetLabel(logItem.getTargetLabel());
            dto.setDetail(logItem.getDetail());
            dto.setIpAddress(logItem.getIpAddress());
            dto.setCreatedAt(logItem.getCreatedAt());
            return dto;
        }).toList();

        return PageResponse.of(items, result.getTotal(), p, s);
    }

    /**
     * 获取审计日志统计概览。
     */
    public AdminAuditStatsResponse getStats() {
        AdminAuditStatsResponse stats = new AdminAuditStatsResponse();

        Long total = auditLogMapper.selectCount(null);
        stats.setTotalCount(total != null ? total : 0L);

        LocalDateTime startOfToday = LocalDate.now().atStartOfDay();
        Long today = auditLogMapper.selectCount(
                new LambdaQueryWrapper<AdminAuditLog>().ge(AdminAuditLog::getCreatedAt, startOfToday)
        );
        stats.setTodayCount(today != null ? today : 0L);

        Long highRisk = auditLogMapper.selectCount(
                new LambdaQueryWrapper<AdminAuditLog>().in(AdminAuditLog::getAction, HIGH_RISK_ACTIONS)
        );
        stats.setHighRiskCount(highRisk != null ? highRisk : 0L);

        Map<String, Long> moduleCounts = new LinkedHashMap<>();
        for (String mod : MODULES) {
            Long cnt = auditLogMapper.selectCount(
                    new LambdaQueryWrapper<AdminAuditLog>().eq(AdminAuditLog::getModule, mod)
            );
            moduleCounts.put(mod, cnt != null ? cnt : 0L);
        }
        stats.setModuleCounts(moduleCounts);

        return stats;
    }

    private String truncate(String str, int maxLen) {
        if (str == null) return null;
        return str.length() <= maxLen ? str : str.substring(0, maxLen) + "...";
    }

    private String resolveClientIp() {
        try {
            ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs == null) return "127.0.0.1";
            HttpServletRequest req = attrs.getRequest();
            String ip = req.getHeader("X-Forwarded-For");
            if (ip != null && !ip.isBlank() && !"unknown".equalsIgnoreCase(ip)) {
                ip = ip.split(",")[0].trim();
            } else {
                ip = req.getHeader("X-Real-IP");
            }
            if (ip == null || ip.isBlank() || "unknown".equalsIgnoreCase(ip)) {
                ip = req.getRemoteAddr();
            }
            if ("0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
                return "127.0.0.1";
            }
            return ip != null ? ip : "127.0.0.1";
        } catch (Exception e) {
            return "127.0.0.1";
        }
    }
}
