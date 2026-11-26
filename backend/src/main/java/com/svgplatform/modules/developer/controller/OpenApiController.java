package com.svgplatform.modules.developer.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.infrastructure.vectorizer.VectorizerClient;
import com.svgplatform.modules.developer.dto.OpenApiPingResponse;
import com.svgplatform.modules.developer.dto.OpenApiSvgToPngRequest;
import com.svgplatform.modules.developer.dto.OpenApiVectorizeResponse;
import com.svgplatform.modules.developer.service.DeveloperApiKeyService;
import com.svgplatform.modules.developer.service.DeveloperApiKeyService.ConsumedContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.batik.transcoder.TranscoderInput;
import org.apache.batik.transcoder.TranscoderOutput;
import org.apache.batik.transcoder.image.PNGTranscoder;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 面向第三方开发者和在线沙盒调用的开放 API 控制器 (/api/v1/**)。
 * <p>
 * 采用凭据 Header (X-API-Key: vg_live_...) 认证、微秒级 Redis 速率限制与每日配额管理。
 */
@Slf4j
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OpenApiController {

    private final DeveloperApiKeyService developerApiKeyService;
    private final VectorizerClient vectorizerClient;
    private final ObjectMapper objectMapper;

    private static final Pattern PATH_COUNT_PATTERN = Pattern.compile("<path\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern NODE_COUNT_PATTERN = Pattern.compile("[MmLlHhVvCcSsQqTtAaZz]");
    private static final Pattern VIEWBOX_PATTERN = Pattern.compile("viewBox\\s*=\\s*[\"']([0-9.\\s-]+)[\"']", Pattern.CASE_INSENSITIVE);
    private static final Pattern WIDTH_PATTERN = Pattern.compile("width\\s*=\\s*[\"']([0-9.]+)(?:px)?[\"']", Pattern.CASE_INSENSITIVE);
    private static final Pattern HEIGHT_PATTERN = Pattern.compile("height\\s*=\\s*[\"']([0-9.]+)(?:px)?[\"']", Pattern.CASE_INSENSITIVE);

    /**
     * 开发者凭据联通性探活接口 (Ping)
     */
    @GetMapping("/ping")
    public ApiResponse<OpenApiPingResponse> ping(
            @RequestHeader(value = "X-API-Key", required = false) String apiKeyHeader,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        String key = resolveApiKey(apiKeyHeader, authHeader);
        String clientIp = resolveClientIp(request);

        ConsumedContext ctx = developerApiKeyService.validateAndConsume(key, "/api/v1/ping", "GET", clientIp);
        setRateLimitHeaders(response, ctx);
        developerApiKeyService.recordUsageAsync(ctx.apiKey().getId(), ctx.apiKey().getUserId(),
                "/api/v1/ping", "GET", 200, 1L, clientIp);

        OpenApiPingResponse pingResp = OpenApiPingResponse.builder()
                .status("ok")
                .keyName(ctx.apiKey().getName())
                .userId(ctx.apiKey().getUserId())
                .rateLimitPerMin(ctx.apiKey().getRateLimitPerMin())
                .dailyQuota(ctx.apiKey().getDailyQuota())
                .remainingDailyQuota(ctx.remainingQuota())
                .serverTime(LocalDateTime.now())
                .message("API Key 验证通过，服务运行正常")
                .build();

        return ApiResponse.success(pingResp);
    }

    /**
     * 图片智能矢量化开放接口 (Image to SVG)
     */
    @PostMapping(value = "/vectorize", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<OpenApiVectorizeResponse> vectorize(
            @RequestHeader(value = "X-API-Key", required = false) String apiKeyHeader,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "colormode", required = false, defaultValue = "color") String colorMode,
            @RequestParam(value = "filterSpeckle", required = false, defaultValue = "4") Integer filterSpeckle,
            @RequestParam(value = "colorPrecision", required = false, defaultValue = "6") Integer colorPrecision,
            @RequestParam(value = "gradientStep", required = false, defaultValue = "16") Integer gradientStep,
            @RequestParam(value = "cornerThreshold", required = false, defaultValue = "60") Integer cornerThreshold,
            @RequestParam(value = "segmentLength", required = false, defaultValue = "4") Integer segmentLength,
            @RequestParam(value = "spliceThreshold", required = false, defaultValue = "45") Integer spliceThreshold,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        long startTime = System.currentTimeMillis();
        String key = resolveApiKey(apiKeyHeader, authHeader);
        String clientIp = resolveClientIp(request);

        ConsumedContext ctx = developerApiKeyService.validateAndConsume(key, "/api/v1/vectorize", "POST", clientIp);
        setRateLimitHeaders(response, ctx);

        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "上传的图片文件不能为空");
        }

        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "image.png";
        if (file.getSize() > 15 * 1024 * 1024) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "图片大小超出 15MB 限制");
        }

        try {
            Map<String, Object> params = new LinkedHashMap<>();
            params.put("colormode", "binary".equalsIgnoreCase(colorMode) ? "binary" : "color");
            params.put("filter_speckle", Math.clamp(filterSpeckle != null ? filterSpeckle : 4, 0, 64));
            params.put("color_precision", Math.clamp(colorPrecision != null ? colorPrecision : 6, 1, 8));
            params.put("gradient_step", Math.clamp(gradientStep != null ? gradientStep : 16, 0, 64));
            params.put("corner_threshold", Math.clamp(cornerThreshold != null ? cornerThreshold : 60, 0, 180));
            params.put("segment_length", Math.clamp(segmentLength != null ? segmentLength : 4, 1, 32));
            params.put("splice_threshold", Math.clamp(spliceThreshold != null ? spliceThreshold : 45, 0, 180));

            String paramsJson = objectMapper.writeValueAsString(params);
            String svg = vectorizerClient.vectorize(file.getBytes(), filename, paramsJson);

            long elapsed = System.currentTimeMillis() - startTime;

            // 解析 SVG 尺寸与路径节点数
            int width = parseDim(svg, WIDTH_PATTERN, VIEWBOX_PATTERN, 0, 800);
            int height = parseDim(svg, HEIGHT_PATTERN, VIEWBOX_PATTERN, 1, 600);
            int pathCount = countMatches(svg, PATH_COUNT_PATTERN);
            int nodeCount = countMatches(svg, NODE_COUNT_PATTERN);

            developerApiKeyService.recordUsageAsync(ctx.apiKey().getId(), ctx.apiKey().getUserId(),
                    "/api/v1/vectorize", "POST", 200, elapsed, clientIp);

            OpenApiVectorizeResponse result = OpenApiVectorizeResponse.builder()
                    .svg(svg)
                    .width(width)
                    .height(height)
                    .pathCount(pathCount)
                    .nodeCount(nodeCount)
                    .processTimeMs(elapsed)
                    .build();

            return ApiResponse.success(result);
        } catch (BusinessException be) {
            developerApiKeyService.recordUsageAsync(ctx.apiKey().getId(), ctx.apiKey().getUserId(),
                    "/api/v1/vectorize", "POST", be.getCode(), System.currentTimeMillis() - startTime, clientIp);
            throw be;
        } catch (Exception e) {
            long elapsed = System.currentTimeMillis() - startTime;
            log.error("OpenAPI 矢量化处理异常", e);
            developerApiKeyService.recordUsageAsync(ctx.apiKey().getId(), ctx.apiKey().getUserId(),
                    "/api/v1/vectorize", "POST", 500, elapsed, clientIp);
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "矢量化处理失败: " + e.getMessage());
        }
    }

    /**
     * 矢量 SVG 转高分辨率 PNG 位图开放接口
     */
    @PostMapping("/svg-to-png")
    public ApiResponse<Map<String, Object>> svgToPng(
            @RequestHeader(value = "X-API-Key", required = false) String apiKeyHeader,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody OpenApiSvgToPngRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        long startTime = System.currentTimeMillis();
        String key = resolveApiKey(apiKeyHeader, authHeader);
        String clientIp = resolveClientIp(request);

        ConsumedContext ctx = developerApiKeyService.validateAndConsume(key, "/api/v1/svg-to-png", "POST", clientIp);
        setRateLimitHeaders(response, ctx);

        try {
            String cleanSvg = req.getSvg();
            // 剥离可能存在的动画 style 避免 Batik 解析 CSS3 崩溃
            cleanSvg = cleanSvg.replaceAll("(?s)<style\\s+id=[\"']vg-anim-style[\"'].*?</style>", "");

            PNGTranscoder transcoder = new PNGTranscoder();
            int scale = (req.getScale() != null && req.getScale() >= 1 && req.getScale() <= 4) ? req.getScale() : 2;

            int baseWidth = parseDim(cleanSvg, WIDTH_PATTERN, VIEWBOX_PATTERN, 0, 800);
            int baseHeight = parseDim(cleanSvg, HEIGHT_PATTERN, VIEWBOX_PATTERN, 1, 600);

            transcoder.addTranscodingHint(PNGTranscoder.KEY_WIDTH, (float) (baseWidth * scale));
            transcoder.addTranscodingHint(PNGTranscoder.KEY_HEIGHT, (float) (baseHeight * scale));

            ByteArrayOutputStream os = new ByteArrayOutputStream();
            transcoder.transcode(
                    new TranscoderInput(new ByteArrayInputStream(cleanSvg.getBytes(StandardCharsets.UTF_8))),
                    new TranscoderOutput(os)
            );

            byte[] pngBytes = os.toByteArray();
            String base64 = Base64.getEncoder().encodeToString(pngBytes);
            long elapsed = System.currentTimeMillis() - startTime;

            developerApiKeyService.recordUsageAsync(ctx.apiKey().getId(), ctx.apiKey().getUserId(),
                    "/api/v1/svg-to-png", "POST", 200, elapsed, clientIp);

            Map<String, Object> map = new LinkedHashMap<>();
            map.put("mimeType", "image/png");
            map.put("width", baseWidth * scale);
            map.put("height", baseHeight * scale);
            map.put("byteSize", pngBytes.length);
            map.put("dataUri", "data:image/png;base64," + base64);
            map.put("processTimeMs", elapsed);

            return ApiResponse.success(map);
        } catch (Exception e) {
            long elapsed = System.currentTimeMillis() - startTime;
            log.error("OpenAPI SVG 转 PNG 异常", e);
            developerApiKeyService.recordUsageAsync(ctx.apiKey().getId(), ctx.apiKey().getUserId(),
                    "/api/v1/svg-to-png", "POST", 500, elapsed, clientIp);
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "SVG 转 PNG 失败: " + e.getMessage());
        }
    }

    private String resolveApiKey(String apiKeyHeader, String authHeader) {
        if (StringUtils.hasText(apiKeyHeader)) {
            return apiKeyHeader.trim();
        }
        if (StringUtils.hasText(authHeader)) {
            return authHeader.trim();
        }
        return "";
    }

    private String resolveClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(xff) && !"unknown".equalsIgnoreCase(xff)) {
            int commaIdx = xff.indexOf(',');
            return commaIdx > 0 ? xff.substring(0, commaIdx).trim() : xff.trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (StringUtils.hasText(realIp) && !"unknown".equalsIgnoreCase(realIp)) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }

    private void setRateLimitHeaders(HttpServletResponse response, ConsumedContext ctx) {
        response.setHeader("X-RateLimit-Limit", String.valueOf(ctx.apiKey().getRateLimitPerMin()));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(ctx.remainingRate()));
        response.setHeader("X-Quota-Daily-Limit", String.valueOf(ctx.apiKey().getDailyQuota()));
        response.setHeader("X-Quota-Daily-Remaining", String.valueOf(ctx.remainingQuota()));
    }

    private int countMatches(String str, Pattern pattern) {
        if (str == null) return 0;
        Matcher m = pattern.matcher(str);
        int count = 0;
        while (m.find()) count++;
        return count;
    }

    private int parseDim(String svg, Pattern directPattern, Pattern viewBoxPattern, int boxIndex, int fallback) {
        Matcher m = directPattern.matcher(svg);
        if (m.find()) {
            try {
                return (int) Float.parseFloat(m.group(1));
            } catch (Exception ignored) {}
        }
        Matcher vb = viewBoxPattern.matcher(svg);
        if (vb.find()) {
            String[] parts = vb.group(1).trim().split("[\\s,]+");
            if (parts.length >= 4) {
                try {
                    return (int) Float.parseFloat(parts[2 + boxIndex]);
                } catch (Exception ignored) {}
            }
        }
        return fallback;
    }
}
