package com.svgplatform.modules.community.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * 公告数据。
 */
@Data
public class AnnouncementResponse implements Serializable {
    private String title;
    private String content;
    private String bgColor;
    private String textColor;
    private String bgImageUrl;
    private Double bgOpacity;
    
    // 新增：左侧欢迎卡片的背景配置
    private String heroBgColor;
    private String heroBgImageUrl;
    private Double heroBgOpacity;
}