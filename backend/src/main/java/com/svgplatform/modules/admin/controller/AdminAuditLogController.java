package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.AdminAuditLogResponse;
import com.svgplatform.modules.admin.dto.AdminAuditStatsResponse;
import com.svgplatform.modules.admin.service.AdminAuditLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 管理员 - 操作审计日志查询与统计控制器。
 */
@RestController
@RequestMapping("/api/admin/audit-logs")
@RequiredArgsConstructor
public class AdminAuditLogController {

    private final AdminAuditLogService adminAuditLogService;

    /**
     * 分页查询管理员操作审计日志。
     *
     * @param module  模块筛选（all / USER / POST / COMMENT / REPORT / SENSITIVE / TAG / ANNOUNCEMENT / SYSTEM）
     * @param action  动作筛选（all / HIGH_RISK / 具体动作码）
     * @param keyword 关键词（匹配操作对象、详情、管理员用户名或IP）
     */
    @GetMapping
    public ApiResponse<PageResponse<AdminAuditLogResponse>> list(
            @RequestParam(value = "module", required = false, defaultValue = "all") String module,
            @RequestParam(value = "action", required = false, defaultValue = "all") String action,
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size
    ) {
        return ApiResponse.success(adminAuditLogService.list(module, action, keyword, page, size));
    }

    /**
     * 获取操作审计日志统计概览。
     */
    @GetMapping("/stats")
    public ApiResponse<AdminAuditStatsResponse> getStats() {
        return ApiResponse.success(adminAuditLogService.getStats());
    }
}
