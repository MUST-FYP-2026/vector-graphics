package com.svgplatform.modules.admin.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 敏感词库实体（对应 sensitive_words 表）。
 */
@Data
@TableName("sensitive_words")
public class SensitiveWord implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 敏感词内容 */
    private String word;

    /** 分类：abuse(辱骂攻击) / ad(垃圾广告) / porn(低俗色情) / contraband(违禁品) / other(其他) */
    private String category;

    /** 处置策略：REJECT(直接拦截报错) / REPLACE(替换为***) */
    private String strategy;

    /** 是否启用：1启用 / 0禁用 */
    private Integer enabled;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
