package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.UpdateStatusRequest;
import com.svgplatform.modules.admin.service.AdminPostService;
import com.svgplatform.modules.community.dto.PostResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/posts")
@RequiredArgsConstructor
public class AdminPostController {

    private final AdminPostService adminPostService;

    @GetMapping
    public ApiResponse<PageResponse<PostResponse>> list(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "status", required = false, defaultValue = "normal") String status,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size) {
        return ApiResponse.success(adminPostService.list(keyword, status, page, size));
    }
    @CacheEvict(value = "posts", allEntries = true)
    @PatchMapping("/{id}/status")
    public ApiResponse<Void> updateStatus(
            @PathVariable("id") Long id,
            @Valid @RequestBody UpdateStatusRequest req) {
        adminPostService.updateStatus(id, req.getStatus());
        return ApiResponse.success();
    }
    @CacheEvict(value = "posts", allEntries = true)
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable("id") Long id) {
        adminPostService.delete(id);
        return ApiResponse.success();
    }
}