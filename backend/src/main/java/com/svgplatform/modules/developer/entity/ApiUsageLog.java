package com.svgplatform.modules.developer.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 开放平台 API 调用明细日志实体。
 */
@Data
@TableName("api_usage_logs")
public class ApiUsageLog {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long apiKeyId;

    private Long userId;

    /** 请求端点，如 /api/v1/vectorize */
    private String endpoint;

    /** HTTP 方法: GET / POST */
    private String method;

    /** HTTP 状态码: 200, 400, 401, 403, 429, 500 */
    private Integer statusCode;

    /** 处理耗时(ms) */
    private Long processTimeMs;

    /** 客户端 IP */
    private String clientIp;

    private LocalDateTime createdAt;
}
