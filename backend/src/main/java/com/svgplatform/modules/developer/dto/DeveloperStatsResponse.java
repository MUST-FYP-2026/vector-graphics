package com.svgplatform.modules.developer.dto;

import lombok.Data;

import java.util.List;

@Data
public class DeveloperStatsResponse {

    /** 有效 API Key 总数 */
    private Integer activeKeyCount;

    /** 累计调用总次数 */
    private Long totalCalls;

    /** 今日调用总次数 */
    private Long todayCalls;

    /** 今日剩余总额度 */
    private Long todayRemainingQuota;

    /** 今日调用成功率（%） */
    private Double successRate;

    /** 平均响应耗时（ms） */
    private Long avgProcessTimeMs;

    /** 最近调用明细记录（最多 20 条） */
    private List<ApiUsageLogResponse> recentLogs;
}
