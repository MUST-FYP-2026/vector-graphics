package com.svgplatform.modules.notification.dto;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 站内通知响应 DTO。
 */
@Data
public class NotificationResponse {

    private Long id;
    private String type;
    private String title;
    private String content;
    private String targetType;
    private Long targetId;
    private Integer isRead;
    private LocalDateTime createdAt;

    /** 触发者信息（点赞/评论/收藏的用户，系统通知为 null） */
    private ActorInfo actor;

    @Data
    public static class ActorInfo {
        private Long id;
        private String username;
        private String avatarUrl;
    }
}
