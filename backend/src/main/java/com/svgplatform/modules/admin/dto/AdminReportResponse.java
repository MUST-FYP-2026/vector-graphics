package com.svgplatform.modules.admin.dto;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 管理员视角举报列表项 DTO。
 */
@Data
public class AdminReportResponse {

    private Long id;

    /** 举报人信息 */
    private Long reporterId;
    private String reporterName;
    private String reporterAvatar;

    /** 被举报目标信息 */
    private String targetType;
    private Long targetId;
    /** 关联作品 ID（用于前端点击跳转详情页） */
    private Long targetPostId;
    /** 被举报作品标题或评论内容摘要 */
    private String targetTitle;
    /** 被举报作品封面（若有） */
    private String targetCoverUrl;
    /** 被举报内容当前状态：normal / hidden / deleted */
    private String targetStatus;

    /** 被举报内容作者信息 */
    private Long targetAuthorId;
    private String targetAuthorName;

    /** 举报原因 */
    private String reason;

    /** 举报状态：pending / resolved / rejected */
    private String status;

    private LocalDateTime createdAt;
}
