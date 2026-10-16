package com.svgplatform.common.constant;

public final class ErrorCode {

    private ErrorCode() {}

    public static final int OK = 0;
    public static final int BAD_REQUEST = 400;
    public static final int UNAUTHORIZED = 401;
    public static final int FORBIDDEN = 403;
    public static final int NOT_FOUND = 404;
    public static final int CONFLICT = 409;
    /** 请求过于频繁（接口限流）—— 2026-10-16 新增 */
    public static final int TOO_MANY_REQUESTS = 429;
    public static final int INTERNAL_ERROR = 500;
}