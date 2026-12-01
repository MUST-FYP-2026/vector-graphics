package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.admin.service.AdminTagService;
import com.svgplatform.modules.community.entity.Tag;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/tags")
@RequiredArgsConstructor
public class AdminTagController {

    private final AdminTagService adminTagService;

    @GetMapping
    public ApiResponse<List<Tag>> list() {
        return ApiResponse.success(adminTagService.listAll());
    }
    @CacheEvict(value = {"tags", "posts"}, allEntries = true)
    @PostMapping
    public ApiResponse<Tag> create(@RequestBody NameReq req) {
        return ApiResponse.success(adminTagService.create(req.getName()));
    }
    @CacheEvict(value = {"tags", "posts"}, allEntries = true)
    @PatchMapping("/{id}")
    public ApiResponse<Void> update(@PathVariable("id") Long id, @RequestBody NameReq req) {
        adminTagService.update(id, req.getName());
        return ApiResponse.success();
    }
    @CacheEvict(value = {"tags", "posts"}, allEntries = true)
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable("id") Long id) {
        adminTagService.delete(id);
        return ApiResponse.success();
    }

    @Data
    public static class NameReq {
        private String name;
    }
}