package com.svgplatform.modules.admin.dto;

import lombok.Data;

/**
 * 管理员新增/修改敏感词请求 DTO。
 */
@Data
public class SensitiveWordRequest {

    /** 单个敏感词或按换行/逗号分隔的批量敏感词 */
    private String word;

    /** 分类：abuse / ad / porn / contraband / other */
    private String category;

    /** 处置策略：REJECT / REPLACE */
    private String strategy;

    /** 是否启用：1 / 0 */
    private Integer enabled;
}
