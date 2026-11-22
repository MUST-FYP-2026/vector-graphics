package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.common.service.SensitiveWordService;
import com.svgplatform.modules.admin.dto.SensitiveCheckResult;
import com.svgplatform.modules.admin.dto.SensitiveWordRequest;
import com.svgplatform.modules.admin.entity.SensitiveWord;
import com.svgplatform.modules.admin.service.AdminAuditLogService;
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
    private final AdminAuditLogService auditLogService;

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
        auditLogService.record(
                "SENSITIVE",
                "SENSITIVE_ADD",
                "SENSITIVE_WORD",
                null,
                "敏感词导入（" + count + " 条）",
                "新增/更新敏感词 " + count + " 条，内容：「" + req.getWord() + "」，分类："
                        + (req.getCategory() != null ? req.getCategory() : "other")
                        + "，策略：" + (req.getStrategy() != null ? req.getStrategy() : "REJECT")
        );
        return ApiResponse.success(Map.of("added", count));
    }

    @PatchMapping("/{id}")
    public ApiResponse<SensitiveWord> update(
            @PathVariable("id") Long id,
            @RequestBody SensitiveWordRequest req
    ) {
        SensitiveWord updated = sensitiveWordService.updateWord(id, req);
        auditLogService.record(
                "SENSITIVE",
                "SENSITIVE_UPDATE",
                "SENSITIVE_WORD",
                id,
                "敏感词「" + updated.getWord() + "」",
                "修改敏感词策略/状态：分类=" + updated.getCategory()
                        + "，策略=" + updated.getStrategy()
                        + "，启用=" + (updated.getEnabled() != null && updated.getEnabled() == 1 ? "是" : "否")
        );
        return ApiResponse.success(updated);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable("id") Long id) {
        sensitiveWordService.deleteWord(id);
        auditLogService.record(
                "SENSITIVE",
                "SENSITIVE_DELETE",
                "SENSITIVE_WORD",
                id,
                "敏感词 #" + id,
                "从 DFA 敏感词库删除词条并重建自动机"
        );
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
