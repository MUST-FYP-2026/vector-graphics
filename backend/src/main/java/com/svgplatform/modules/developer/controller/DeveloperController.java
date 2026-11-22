package com.svgplatform.modules.developer.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.developer.dto.ApiKeyResponse;
import com.svgplatform.modules.developer.dto.ApiUsageLogResponse;
import com.svgplatform.modules.developer.dto.CreateApiKeyRequest;
import com.svgplatform.modules.developer.dto.DeveloperStatsResponse;
import com.svgplatform.modules.developer.service.DeveloperApiKeyService;
import com.svgplatform.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 开发者控制台接口：API Key 管理与用量统计仪表盘。
 */
@RestController
@RequestMapping("/api/developer")
@RequiredArgsConstructor
public class DeveloperController {

    private final DeveloperApiKeyService developerApiKeyService;

    /**
     * 获取当前用户的全部 API Key
     */
    @GetMapping("/keys")
    public ApiResponse<List<ApiKeyResponse>> getMyKeys() {
        return ApiResponse.success(developerApiKeyService.getMyKeys(SecurityUtils.currentUserId()));
    }

    /**
     * 创建新的 API Key
     */
    @PostMapping("/keys")
    public ApiResponse<ApiKeyResponse> createKey(@Valid @RequestBody CreateApiKeyRequest req) {
        return ApiResponse.success(developerApiKeyService.createKey(SecurityUtils.currentUserId(), req));
    }

    /**
     * 吊销指定的 API Key
     */
    @PostMapping("/keys/{id}/revoke")
    public ApiResponse<Void> revokeKey(@PathVariable("id") Long id) {
        developerApiKeyService.revokeKey(SecurityUtils.currentUserId(), id);
        return ApiResponse.success();
    }

    /**
     * 重新生成指定的 API Key Secret
     */
    @PostMapping("/keys/{id}/regenerate")
    public ApiResponse<ApiKeyResponse> regenerateKey(@PathVariable("id") Long id) {
        return ApiResponse.success(developerApiKeyService.regenerateKey(SecurityUtils.currentUserId(), id));
    }

    /**
     * 删除指定的 API Key
     */
    @DeleteMapping("/keys/{id}")
    public ApiResponse<Void> deleteKey(@PathVariable("id") Long id) {
        developerApiKeyService.deleteKey(SecurityUtils.currentUserId(), id);
        return ApiResponse.success();
    }

    /**
     * 获取开发者用量统计仪表盘数据
     */
    @GetMapping("/stats")
    public ApiResponse<DeveloperStatsResponse> getStats() {
        return ApiResponse.success(developerApiKeyService.getStats(SecurityUtils.currentUserId()));
    }

    /**
     * 分页查询调用日志
     */
    @GetMapping("/logs")
    public ApiResponse<PageResponse<ApiUsageLogResponse>> getLogs(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "20") int size
    ) {
        return ApiResponse.success(developerApiKeyService.getLogs(SecurityUtils.currentUserId(), page, size));
    }
}
