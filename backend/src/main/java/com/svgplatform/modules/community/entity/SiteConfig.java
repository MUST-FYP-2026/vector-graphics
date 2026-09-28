package com.svgplatform.modules.community.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 站点配置（key-value）。
 */
@Data
@TableName("site_config")
public class SiteConfig implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 配置键（唯一） */
    private String configKey;

    /** 配置值（通常是 JSON 字符串） */
    private String configValue;

    private LocalDateTime updatedAt;
}