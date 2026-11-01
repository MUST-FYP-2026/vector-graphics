package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.common.service.SensitiveWordService;
import com.svgplatform.modules.admin.dto.SensitiveCheckResult;
import com.svgplatform.modules.admin.dto.SensitiveWordRequest;
import com.svgplatform.modules.admin.entity.SensitiveWord;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 管理员 - 敏感词库管理与在线检测控制器。
 */
@RestController
@RequestMapping("/api/admin/sensitive-words")
@RequiredArgsConstructor
public class AdminSensitiveWordController {

    private final SensitiveWordService sensitiveWordService;

    @GetMapping
    public ApiResponse<PageResponse<SensitiveWord>> list(
            @RequestParam(value = "category", required = false, defaultValue = "all") String category,
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size
    ) {
        return ApiResponse.success(sensitiveWordService.listForAdmin(category, keyword, page, size));
    }

    @PostMapping
    public ApiResponse<Map<String, Integer>> create(@RequestBody SensitiveWordRequest req) {
        int count = sensitiveWordService.addWords(req);
        return ApiResponse.success(Map.of("added", count));
    }

    @PatchMapping("/{id}")
    public ApiResponse<SensitiveWord> update(
            @PathVariable("id") Long id,
            @RequestBody SensitiveWordRequest req
    ) {
        return ApiResponse.success(sensitiveWordService.updateWord(id, req));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable("id") Long id) {
        sensitiveWordService.deleteWord(id);
        return ApiResponse.success();
    }

    @PostMapping("/test")
    public ApiResponse<SensitiveCheckResult> testCheck(@RequestBody TestTextReq req) {
        return ApiResponse.success(sensitiveWordService.checkText(req.getText()));
    }

    @Data
    public static class TestTextReq {
        private String text;
    }
}
