package com.svgplatform.modules.admin.dto;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 管理员视角的评论响应（含所属帖子标题、作者信息）。
 */
@Data
public class AdminCommentResponse implements Serializable {

    private Long id;
    private Long postId;
    private Long userId;
    private Long parentId;
    private String content;
    private String status;
    private LocalDateTime createdAt;

    private String username;
    private String userAvatar;
    private String postTitle;
}