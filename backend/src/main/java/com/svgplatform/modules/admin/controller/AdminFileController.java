package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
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

    /**
     * 扫描所有 status='normal' 但 thumbnail_url 为空的文件，逐个补生成缩略图。
     *
     * @return 补生成成功的文件数
     */
    @PostMapping("/regenerate-thumbnails")
    public ApiResponse<Integer> regenerateThumbnails() {
        int count = adminFileService.regenerateMissingThumbnails();
        log.info("管理员补生成缩略图完成: 成功 {} 条", count);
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
        return ApiResponse.success(count);
    }
}