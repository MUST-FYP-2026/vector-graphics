package com.svgplatform.modules.developer.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OpenApiPingResponse {

    private String status;
    private String keyName;
    private Long userId;
    private Integer rateLimitPerMin;
    private Integer dailyQuota;
    private Long remainingDailyQuota;
    private LocalDateTime serverTime;
    private String message;
}
