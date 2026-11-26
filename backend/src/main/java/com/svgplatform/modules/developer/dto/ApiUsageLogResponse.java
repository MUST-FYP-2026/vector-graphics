package com.svgplatform.modules.developer.dto;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ApiUsageLogResponse {

    private Long id;
    private Long apiKeyId;
    private String keyName;
    private String endpoint;
    private String method;
    private Integer statusCode;
    private Long processTimeMs;
    private String clientIp;
    private LocalDateTime createdAt;
}
