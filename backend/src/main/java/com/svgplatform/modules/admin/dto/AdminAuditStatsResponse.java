package com.svgplatform.modules.admin.dto;

import lombok.Data;

import java.util.Map;

/**
 * 管理员操作审计日志统计概览 DTO。
 */
@Data
public class AdminAuditStatsResponse {

    /** 累计审计日志总数 */
    private long totalCount;

    /** 今日操作数 */
    private long todayCount;

    /** 高危操作数（封禁、删除、违规处置） */
    private long highRiskCount;

    /** 按模块统计的操作次数分布 */
    private Map<String, Long> moduleCounts;
}
