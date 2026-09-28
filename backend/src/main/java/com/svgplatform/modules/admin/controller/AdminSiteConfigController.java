package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.community.dto.AnnouncementResponse;
import com.svgplatform.modules.community.service.SiteConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 管理员 - 公告管理接口。
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminSiteConfigController {

    private final SiteConfigService siteConfigService;

    /** 更新公告 */
    @PatchMapping("/announcement")
    public ApiResponse<AnnouncementResponse> updateAnnouncement(
            @RequestBody AnnouncementResponse req) {
        return ApiResponse.success(siteConfigService.updateAnnouncement(req));
    }
}