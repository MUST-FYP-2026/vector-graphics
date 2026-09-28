package com.svgplatform.modules.community.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.svgplatform.modules.community.dto.AnnouncementResponse;
import com.svgplatform.modules.community.entity.SiteConfig;
import com.svgplatform.modules.community.repository.SiteConfigMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 站点配置业务。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SiteConfigService {

    private static final String KEY_ANNOUNCEMENT = "announcement";

    private final SiteConfigMapper siteConfigMapper;
    private final ObjectMapper objectMapper = new ObjectMapper();

    /** 读取公告 */
    public AnnouncementResponse getAnnouncement() {
        SiteConfig cfg = siteConfigMapper.selectOne(
                new LambdaQueryWrapper<SiteConfig>()
                        .eq(SiteConfig::getConfigKey, KEY_ANNOUNCEMENT)
                        .last("LIMIT 1"));

        AnnouncementResponse resp = new AnnouncementResponse();
        if (cfg == null || cfg.getConfigValue() == null) {
            resp.setTitle("平台公告");
            resp.setContent("");
            resp.setBgColor("#1a1c20");
            resp.setTextColor("#ffffff");
            return resp;
        }
        try {
            return objectMapper.readValue(cfg.getConfigValue(), AnnouncementResponse.class);
        } catch (Exception e) {
            log.warn("解析公告 JSON 失败", e);
            resp.setTitle("平台公告");
            resp.setContent(cfg.getConfigValue());
            resp.setBgColor("#1a1c20");
            resp.setTextColor("#ffffff");
            return resp;
        }
    }

    /** 更新公告 */
    @Transactional
    public AnnouncementResponse updateAnnouncement(AnnouncementResponse req) {
        try {
            String json = objectMapper.writeValueAsString(req);
            SiteConfig cfg = siteConfigMapper.selectOne(
                    new LambdaQueryWrapper<SiteConfig>()
                            .eq(SiteConfig::getConfigKey, KEY_ANNOUNCEMENT)
                            .last("LIMIT 1"));
            if (cfg == null) {
                cfg = new SiteConfig();
                cfg.setConfigKey(KEY_ANNOUNCEMENT);
                cfg.setConfigValue(json);
                siteConfigMapper.insert(cfg);
            } else {
                cfg.setConfigValue(json);
                siteConfigMapper.updateById(cfg);
            }
            return req;
        } catch (Exception e) {
            log.error("更新公告失败", e);
            throw new RuntimeException("更新公告失败");
        }
    }
}