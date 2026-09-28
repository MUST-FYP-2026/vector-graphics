package com.svgplatform.modules.community.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.community.dto.AnnouncementResponse;
import com.svgplatform.modules.community.service.SiteConfigService;
import lombok.RequiredArgsConstructor;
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
    @GetMapping("/announcement")
    public ApiResponse<AnnouncementResponse> getAnnouncement() {
        return ApiResponse.success(siteConfigService.getAnnouncement());
    }

    /** 更新公告（当前登录即可，后续改为管理员） */
    @PatchMapping("/announcement")
    public ApiResponse<AnnouncementResponse> updateAnnouncement(
            @RequestBody AnnouncementResponse req) {
        return ApiResponse.success(siteConfigService.updateAnnouncement(req));
    }
}