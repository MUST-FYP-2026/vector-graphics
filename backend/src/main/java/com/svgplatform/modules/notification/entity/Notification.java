package com.svgplatform.modules.notification.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 站内通知实体，对应 notifications 表。
 */
@Data
@TableName("notifications")
public class Notification implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 接收通知的用户 ID */
    private Long userId;

    /** 触发通知的用户 ID（系统通知为 null） */
    private Long actorId;

    /** 类型: LIKE, FAVORITE, COMMENT, SYSTEM */
    private String type;

    /** 标题 */
    private String title;

    /** 内容摘要 */
    private String content;

    /** 目标类型: POST, COMMENT, SYSTEM 等 */
    private String targetType;

    /** 目标 ID（如 post_id） */
    private Long targetId;

    /** 是否已读：0未读 1已读 */
    private Integer isRead;

    /** 创建时间 */
    private LocalDateTime createdAt;
}
