package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.infrastructure.storage.StorageService;
import com.svgplatform.modules.admin.service.AdminAuditLogService;
import com.svgplatform.modules.community.dto.AnnouncementResponse;
import com.svgplatform.modules.community.service.SiteConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminSiteConfigController {

    private final SiteConfigService siteConfigService;
    private final StorageService storageService;
    private final AdminAuditLogService auditLogService;

    @CacheEvict(value = "site_config", allEntries = true)
    @PatchMapping("/announcement")
    public ApiResponse<AnnouncementResponse> updateAnnouncement(
            @RequestBody AnnouncementResponse req) {
        AnnouncementResponse updated = siteConfigService.updateAnnouncement(req);
        auditLogService.record(
                "ANNOUNCEMENT",
                "ANNOUNCEMENT_UPDATE",
                "ANNOUNCEMENT",
                1L,
                "站点双栏公告",
                "更新公告配置：标题「" + (updated.getTitle() != null ? updated.getTitle() : "")
                        + "」，内容「" + (updated.getContent() != null ? updated.getContent() : "") + "」"
        );
        return ApiResponse.success(updated);
    }

    /** 上传公告背景图 */
    @PostMapping("/announcement/image")
    public ApiResponse<Map<String, String>> uploadImage(
            @RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "文件不能为空");
        }
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "图片不能超过 5MB");
        }
        String original = file.getOriginalFilename();
        String ext = "jpg";
        if (original != null && original.contains(".")) {
            ext = original.substring(original.lastIndexOf('.') + 1).toLowerCase();
        }
        if (!ext.matches("jpg|jpeg|png|webp|gif")) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "只支持 jpg/png/webp/gif");
        }
        String rel = "announcements/" + UUID.randomUUID().toString().replace("-", "") + "." + ext;
        try {
            byte[] bytes = file.getBytes();
            storageService.store(bytes, rel);
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "上传失败");
        }
        Map<String, String> result = new HashMap<>();
        result.put("url", storageService.getPublicUrl(rel));
        return ApiResponse.success(result);
    }
}