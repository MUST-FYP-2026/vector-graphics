package com.svgplatform.modules.conversion.controller;

import com.svgplatform.common.annotation.RateLimit;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.conversion.dto.ConversionResponse;
import com.svgplatform.modules.conversion.dto.ConvertResponse;
import com.svgplatform.modules.conversion.dto.UpscaleResponse;
import com.svgplatform.modules.conversion.service.ConversionService;
import com.svgplatform.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/conversions")
@RequiredArgsConstructor
public class ConversionController {

    private final ConversionService conversionService;

    // TEMP EXP21: business rate limiting disabled for the unlimited benchmark.
    // Restore the @RateLimit annotation after the experiment.
    @PostMapping("/convert")
    public ApiResponse<ConvertResponse> convert(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "params", required = false) String params,
            @RequestParam(value = "taskId", required = false) String taskId
    ) {
        return ApiResponse.success(
                conversionService.convert(SecurityUtils.currentUserId(), file, params, taskId));
    }

    /**
     * SuperSVG 矢量化（调用 AutoDL 云机 GPU 服务）。
     * params 示例：{"path_num":1000,"optimize_iter":0}
     */
    @RateLimit(dimension = RateLimit.Dimension.USER, key = "convert-supersvg", limit = 10, windowSeconds = 60)
    @PostMapping("/convert-supersvg")
    public ApiResponse<ConvertResponse> convertSupersvg(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "params", required = false) String params,
            @RequestParam(value = "taskId", required = false) String taskId
    ) {
        return ApiResponse.success(
                conversionService.convertSupersvg(SecurityUtils.currentUserId(), file, params, taskId));
    }

    /** 探测云机 GPU 服务是否在线（供前端在转换前预检） */
    @GetMapping("/supersvg/health")
    public ApiResponse<Map<String, Object>> supersvgHealth() {
        Map<String, Object> data = new HashMap<>();
        data.put("available", conversionService.isSupersvgAvailable());
        return ApiResponse.success(data);
    }

    @RateLimit(dimension = RateLimit.Dimension.USER, key = "upscale", limit = 100, windowSeconds = 60)
    @PostMapping("/upscale")
    public ApiResponse<UpscaleResponse> upscale(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "model", required = false, defaultValue = "anime") String model,
            @RequestParam(value = "taskId", required = false) String taskId) {
        return ApiResponse.success(conversionService.upscale(SecurityUtils.currentUserId(), file, model, taskId));
    }

    @GetMapping("/{id}")
    public ApiResponse<ConversionResponse> getById(@PathVariable Long id) {
        return ApiResponse.success(conversionService.getById(SecurityUtils.currentUserId(), id));
    }
}
