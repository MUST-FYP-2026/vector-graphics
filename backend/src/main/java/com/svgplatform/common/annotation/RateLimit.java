package com.svgplatform.common.annotation;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 接口限流注解。
 * <p>
 * 用法示例：
 * <pre>{@code
 *   @RateLimit(key = "login", limit = 5, windowSeconds = 60)
 *   @PostMapping("/login")
 *   public ApiResponse<LoginResponse> login(...) { ... }
 * }</pre>
 * <p>
 * 实现：{@code RateLimitAspect} 用 Redis INCR + EXPIRE 做固定窗口计数。
 * 超限抛 {@code BusinessException(code=429)}。
 * <p>
 * 2026-10-16 新增。
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface RateLimit {

    /**
     * 限流维度。
     */
    Dimension dimension() default Dimension.IP;

    /**
     * 业务 key（同维度下区分不同接口），如 "login" / "convert"。
     */
    String key();

    /**
     * 窗口内最大请求次数。
     */
    int limit();

    /**
     * 窗口时长（秒）。
     */
    int windowSeconds();

    /**
     * 超限提示文案。
     */
    String message() default "操作过于频繁，请稍后重试";

    enum Dimension {
        /** 按客户端 IP 限流（登录 / 注册等未登录场景） */
        IP,
        /** 按登录用户 ID 限流；未登录时退回 IP */
        USER
    }
}