package com.svgplatform.modules.stats.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.stats.dto.StatsOverview;
import com.svgplatform.modules.stats.service.StatsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stats")
@RequiredArgsConstructor
public class StatsController {

    private final StatsService statsService;

    @GetMapping("/overview")
    public ApiResponse<StatsOverview> overview() {
        return ApiResponse.success(statsService.overview());
    }
}