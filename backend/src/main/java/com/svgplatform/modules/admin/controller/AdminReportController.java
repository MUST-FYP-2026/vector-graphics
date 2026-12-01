package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.AdminReportHandleRequest;
import com.svgplatform.modules.admin.dto.AdminReportResponse;
import com.svgplatform.modules.admin.service.AdminReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 管理员 - 举报审核与内容治理接口。
 */
@RestController
@RequestMapping("/api/admin/reports")
@RequiredArgsConstructor
public class AdminReportController {

    private final AdminReportService adminReportService;

    /**
     * 分页查询举报列表。
     */
    @GetMapping
    public ApiResponse<PageResponse<AdminReportResponse>> list(
            @RequestParam(value = "status", required = false, defaultValue = "all") String status,
            @RequestParam(value = "targetType", required = false, defaultValue = "all") String targetType,
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size) {
        return ApiResponse.success(adminReportService.list(status, targetType, keyword, page, size));
    }

    /**
     * 获取待处理举报数。
     */
    @GetMapping("/pending-count")
    public ApiResponse<Map<String, Long>> getPendingCount() {
        return ApiResponse.success(Map.of("pendingCount", adminReportService.countPending()));
    }

    /**
     * 审核并处理某条举报。
     */
    @PostMapping("/{id}/handle")
    public ApiResponse<Void> handle(
            @PathVariable("id") Long id,
            @Valid @RequestBody AdminReportHandleRequest req) {
        adminReportService.handleReport(id, req);
        return ApiResponse.success();
    }

    /**
     * 删除举报记录。
     */
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable("id") Long id) {
        adminReportService.delete(id);
        return ApiResponse.success();
    }
}
