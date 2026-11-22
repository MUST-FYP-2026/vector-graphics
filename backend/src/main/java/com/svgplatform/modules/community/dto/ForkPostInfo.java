package com.svgplatform.modules.community.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * 二次创作关联的源作品简要信息。
 */
@Data
public class ForkPostInfo implements Serializable {

    /** 原作品 ID */
    private Long id;

    /** 原作品标题 */
    private String title;

    /** 原作品封面图 URL */
    private String coverUrl;

    /** 原作者用户 ID */
    private Long authorId;

    /** 原作者用户名 */
    private String authorName;
}
