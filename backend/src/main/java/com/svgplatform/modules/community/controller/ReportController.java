package com.svgplatform.modules.community.controller;

import com.svgplatform.common.annotation.RateLimit;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.community.dto.ReportCreateRequest;
import com.svgplatform.modules.community.service.ReportService;
import com.svgplatform.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 社区举报接口（用户端）。
 */
@RestController
@RequestMapping("/api/community/reports")
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;

    /**
     * 提交举报（作品或评论）。
     */
    @RateLimit(dimension = RateLimit.Dimension.USER, key = "report-create", limit = 10, windowSeconds = 60)
    @PostMapping
    public ApiResponse<Void> create(@Valid @RequestBody ReportCreateRequest req) {
        reportService.createReport(SecurityUtils.currentUserId(), req);
        return ApiResponse.success();
    }
}
