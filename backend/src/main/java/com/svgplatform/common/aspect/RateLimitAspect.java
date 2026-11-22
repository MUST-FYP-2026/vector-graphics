package com.svgplatform.common.aspect;

import com.svgplatform.common.annotation.RateLimit;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Collections;

/**
 * {@code RateLimit} 的切面实现。
 * <p>
 * 算法：Redis 固定窗口计数
 * <ul>
 *   <li>Key：{@code vg:rate:{key}:{subject}}</li>
 *   <li>subject：{@code ip:1.2.3.4} 或 {@code u:123}</li>
 *   <li>INCR 后若为 1 则 EXPIRE，Lua 保证原子性</li>
 *   <li>INCR 返回 &gt; limit 抛 BusinessException(429)</li>
 * </ul>
 * <p>
 * Redis 故障时不阻塞业务，仅记录 warn 后放行。
 * <p>
 * 2026-10-16 新增。
 */
@Aspect
@Component
@RequiredArgsConstructor
@Slf4j
public class RateLimitAspect {

    /** Key 前缀，与 vg:cache: / vg:lock: 区分 */
    private static final String RATE_PREFIX = "vg:rate:";

    /**
     * Lua 脚本：原子 INCR，首次设 EXPIRE。
     * KEYS[1] = key；ARGV[1] = 窗口秒数；返回当前计数。
     */
    private static final DefaultRedisScript<Long> SCRIPT = new DefaultRedisScript<>(
        "local current = redis.call('INCR', KEYS[1]) " +
        "if current == 1 then " +
        "  redis.call('EXPIRE', KEYS[1], ARGV[1]) " +
        "else " +
        "  local ttl = redis.call('TTL', KEYS[1]) " +
        "  if ttl == -1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end " +
        "end " +
        "return current",
        Long.class
    );

    /**
     * 限流脚本必须使用字符串序列化。通用 RedisTemplate 使用 JSON 序列化时，
     * "60" 会被编码成带引号的 JSON 字符串，Redis 的 EXPIRE 会因此报参数错误。
     */
    private final StringRedisTemplate redisTemplate;
    private final HttpServletRequest request;

    @Around("@annotation(rateLimit)")
    public Object around(ProceedingJoinPoint pjp, RateLimit rateLimit) throws Throwable {
        String subject = resolveSubject(rateLimit.dimension());
        String key = RATE_PREFIX + rateLimit.key() + ":" + subject;

        Long count;
        try {
            count = redisTemplate.execute(
                SCRIPT,
                Collections.singletonList(key),
                String.valueOf(rateLimit.windowSeconds())
            );
        } catch (Exception e) {
            // Redis 故障不应阻塞业务，仅告警后放行
            log.warn("[限流] Redis 执行失败，跳过限流: key={}", key, e);
            return pjp.proceed();
        }

        if (count != null && count > rateLimit.limit()) {
            log.warn("[限流] 触发 key={} count={} limit={} window={}s",
                key, count, rateLimit.limit(), rateLimit.windowSeconds());
            throw new BusinessException(ErrorCode.TOO_MANY_REQUESTS, rateLimit.message());
        }

        return pjp.proceed();
    }

    /**
     * 按维度解析限流主体。
     */
    private String resolveSubject(RateLimit.Dimension dimension) {
        if (dimension == RateLimit.Dimension.USER) {
            Long userId = currentUserIdOrNull();
            if (userId != null) return "u:" + userId;
        }
        return "ip:" + clientIp();
    }

    /**
     * 取客户端 IP：优先 X-Forwarded-For（CDN / Nginx 反代），退回 X-Real-IP，最后 RemoteAddr。
     */
    private String clientIp() {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            int comma = xff.indexOf(',');
            return (comma > 0 ? xff.substring(0, comma) : xff).trim();
        }
        String xri = request.getHeader("X-Real-IP");
        if (xri != null && !xri.isBlank()) return xri.trim();
        String ra = request.getRemoteAddr();
        return ra == null ? "unknown" : ra;
    }

    /**
     * 安全取当前登录用户 ID，未登录 / 非 UserPrincipal 返回 null。
     */
    private Long currentUserIdOrNull() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth == null || !auth.isAuthenticated()) return null;
            Object principal = auth.getPrincipal();
            if (principal instanceof UserPrincipal up) return up.getId();
            return null;
        } catch (Exception e) {
            return null;
        }
    }
}
