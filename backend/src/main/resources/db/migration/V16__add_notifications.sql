-- -------------------------------------------------------------
-- V16: 站内通知系统
-- -------------------------------------------------------------

CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL COMMENT '接收通知的用户ID',
    actor_id BIGINT DEFAULT NULL COMMENT '触发通知的用户ID（如点赞/评论者，系统通知则为NULL）',
    type VARCHAR(32) NOT NULL COMMENT '类型: LIKE, FAVORITE, COMMENT, SYSTEM',
    title VARCHAR(128) NOT NULL COMMENT '通知标题',
    content VARCHAR(512) NOT NULL COMMENT '通知正文或引用的内容片段',
    target_type VARCHAR(32) DEFAULT NULL COMMENT '目标类型: POST, COMMENT, SYSTEM',
    target_id BIGINT DEFAULT NULL COMMENT '目标ID（如 post_id）',
    is_read TINYINT NOT NULL DEFAULT 0 COMMENT '0未读 1已读',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_notifications_user_read (user_id, is_read, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='站内通知表';
