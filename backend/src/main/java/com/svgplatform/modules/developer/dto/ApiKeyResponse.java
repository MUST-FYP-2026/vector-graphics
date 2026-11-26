package com.svgplatform.modules.developer.dto;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ApiKeyResponse {

    private Long id;
    private Long userId;
    private String name;
    private String accessKey;
    private Integer rateLimitPerMin;
    private Integer dailyQuota;
    private Integer remainingDailyQuota;
    private String status;
    private Long totalCalls;
    private LocalDateTime lastUsedAt;
    private String lastUsedIp;
    private LocalDateTime createdAt;
}
