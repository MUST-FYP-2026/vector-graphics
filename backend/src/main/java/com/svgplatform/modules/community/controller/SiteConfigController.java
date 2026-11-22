package com.svgplatform.modules.community.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.community.dto.AnnouncementResponse;
import com.svgplatform.modules.community.service.SiteConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.web.bind.annotation.*;

/**
 * 站点配置接口。
 * <p>
 * TODO: 后续加管理员系统后，把 PATCH 接口归到管理员权限。
 */
@RestController
@RequestMapping("/api/site-config")
@RequiredArgsConstructor
public class SiteConfigController {

    private final SiteConfigService siteConfigService;

    /** 读公告（公开） */
    @Cacheable(value = "site_config")
    @GetMapping("/announcement")
    public ApiResponse<AnnouncementResponse> getAnnouncement() {
        return ApiResponse.success(siteConfigService.getAnnouncement());
    }

    // PATCH 已移到 /api/admin/announcement（仅管理员）
}