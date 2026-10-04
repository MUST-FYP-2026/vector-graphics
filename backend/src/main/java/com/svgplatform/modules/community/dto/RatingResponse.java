package com.svgplatform.modules.community.dto;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 单条评分响应体。
 */
@Data
public class RatingResponse implements Serializable {

    private Long id;
    private Long postId;
    private Long userId;
    private Integer score;
    private String recommend;
    private String content;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    /** 评分者用户名 */
    private String username;
    private String userAvatar;

    /** 是否当前用户自己的评分 */
    private Boolean mine;
}