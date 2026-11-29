package com.svgplatform.modules.conversion.controller;

import com.svgplatform.common.annotation.RateLimit;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.conversion.dto.BatchConvertResponse;
import com.svgplatform.modules.conversion.dto.BatchStatusRequest;
import com.svgplatform.modules.conversion.dto.BatchZipRequest;
import com.svgplatform.modules.conversion.dto.ConversionResponse;
import com.svgplatform.modules.conversion.dto.ConvertResponse;
import com.svgplatform.modules.conversion.dto.SvgOptimizeRequest;
import com.svgplatform.modules.conversion.dto.SvgOptimizeResponse;
import com.svgplatform.modules.conversion.dto.UpscaleResponse;
import com.svgplatform.modules.conversion.service.ConversionService;
import com.svgplatform.modules.conversion.service.SvgOptimizerService;
import com.svgplatform.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/conversions")
@RequiredArgsConstructor
public class ConversionController {

    private final ConversionService conversionService;
    private final SvgOptimizerService svgOptimizerService;

    @RateLimit(dimension = RateLimit.Dimension.USER, key = "convert", limit = 100, windowSeconds = 60)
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

    /**
     * 批量图片转 SVG（单次最多 20 张），通过 RabbitMQ 队列并发处理。
     */
    @RateLimit(dimension = RateLimit.Dimension.USER, key = "batch-convert", limit = 20, windowSeconds = 60)
    @PostMapping("/batch-convert")
    public ApiResponse<BatchConvertResponse> batchConvert(
            @RequestParam("files") MultipartFile[] files,
            @RequestParam(value = "params", required = false) String params,
            @RequestParam(value = "taskIds", required = false) String[] taskIds
    ) {
        return ApiResponse.success(
                conversionService.batchConvert(SecurityUtils.currentUserId(), files, params, taskIds));
    }

    /**
     * 批量查询转换状态与矢量指标。
     */
    @PostMapping("/batch-status")
    public ApiResponse<List<ConversionResponse>> batchStatus(@Valid @RequestBody BatchStatusRequest req) {
        return ApiResponse.success(
                conversionService.getBatchStatus(SecurityUtils.currentUserId(), req.getConversionIds()));
    }

    /**
     * 批量打包下载 SVG ZIP 压缩包。
     */
    @RateLimit(dimension = RateLimit.Dimension.USER, key = "batch-zip", limit = 30, windowSeconds = 60)
    @PostMapping("/batch-zip")
    public ResponseEntity<byte[]> batchZip(@Valid @RequestBody BatchZipRequest req) {
        byte[] zipBytes = conversionService.buildBatchZip(SecurityUtils.currentUserId(), req.getFileIds());
        String rawName = (req.getZipName() == null || req.getZipName().isBlank())
                ? "vector-graphics-batch.zip"
                : req.getZipName().trim().replaceAll("[\\\\/:*?\"<>|]", "_");
        if (!rawName.toLowerCase().endsWith(".zip")) {
            rawName += ".zip";
        }
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/zip"));
        headers.setContentDisposition(ContentDisposition.attachment().filename(rawName, StandardCharsets.UTF_8).build());
        headers.setContentLength(zipBytes.length);
        return ResponseEntity.ok().headers(headers).body(zipBytes);
    }

    /**
     * 服务端 SVG 安全清洗与结构压缩优化。
     */
    @RateLimit(dimension = RateLimit.Dimension.IP, key = "optimize-svg", limit = 60, windowSeconds = 60)
    @PostMapping("/optimize-svg")
    public ApiResponse<SvgOptimizeResponse> optimizeSvg(@Valid @RequestBody SvgOptimizeRequest req) {
        return ApiResponse.success(svgOptimizerService.optimize(req));
    }
}