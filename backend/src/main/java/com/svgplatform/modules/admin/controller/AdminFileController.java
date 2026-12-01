package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.admin.service.AdminAuditLogService;
import com.svgplatform.modules.admin.service.AdminFileService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 管理员 - 文件维护接口。
 * <p>
 * 典型用途：补生成历史数据的缩略图、刷新帖子封面。
 */
@Slf4j
@RestController
@RequestMapping("/api/admin/files")
@RequiredArgsConstructor
public class AdminFileController {

    private final AdminFileService adminFileService;
    private final AdminAuditLogService auditLogService;

    /**
     * 扫描所有 status='normal' 但 thumbnail_url 为空的文件，逐个补生成缩略图。
     *
     * @return 补生成成功的文件数
     */
    @PostMapping("/regenerate-thumbnails")
    public ApiResponse<Integer> regenerateThumbnails() {
        int count = adminFileService.regenerateMissingThumbnails();
        log.info("管理员补生成缩略图完成: 成功 {} 条", count);
        auditLogService.record("SYSTEM", "FILE_MAINTENANCE", "FILE", null, "批量补生成缩略图", "成功补生成 " + count + " 个缺失的缩略图文件");
        return ApiResponse.success(count);
    }

    /**
     * 刷新所有帖子的 cover_url。
     *
     * @return 刷新的帖子数
     */
    @PostMapping("/refresh-post-covers")
    public ApiResponse<Integer> refreshPostCovers() {
        int count = adminFileService.refreshAllPostCovers();
        log.info("管理员刷新帖子封面完成: {} 条", count);
        auditLogService.record("SYSTEM", "FILE_MAINTENANCE", "FILE", null, "批量刷新作品封面", "成功使用缩略图刷新 " + count + " 条作品封面");
        return ApiResponse.success(count);
    }

    /**
     * 手动触发一次存储清理（扫孤儿文件 + 清 trash）。
     * <p>
     * 日常由定时任务自动执行；此接口用于应急或测试。
     *
     * @return 清理统计
     */
    @PostMapping("/cleanup")
    public ApiResponse<Object> cleanup() {
        var result = adminFileService.runCleanup();
        log.info("管理员手动清理完成：扫描 {}，孤儿 {}，移 trash {}，真删 {}",
                result.scanned, result.orphans, result.movedToTrash, result.deleted);
        auditLogService.record("SYSTEM", "FILE_MAINTENANCE", "FILE", null, "手动触发孤儿文件清理",
                "扫描 " + result.scanned + " 个文件，发现孤儿 " + result.orphans + " 个，移入回收站 " + result.movedToTrash + " 个，彻底删除 " + result.deleted + " 个");
        return ApiResponse.success(java.util.Map.of(
                "scanned", result.scanned,
                "orphans", result.orphans,
                "movedToTrash", result.movedToTrash,
                "deleted", result.deleted
        ));
    }
}