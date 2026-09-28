-- V6: 作品评分系统
-- 作者：AI 协作
-- 日期：2026-09-28

CREATE TABLE ratings (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    post_id     BIGINT       NOT NULL COMMENT '作品 ID',
    user_id     BIGINT       NOT NULL COMMENT '评分者 ID',
    score       INT          NOT NULL COMMENT '分数 1-10',
    recommend   VARCHAR(16)  NOT NULL DEFAULT 'neutral' COMMENT '推荐程度：recommend/neutral/not_recommend',
    content     TEXT         NULL     COMMENT '简评',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_ratings_post_user (post_id, user_id),
    KEY idx_ratings_post (post_id),
    KEY idx_ratings_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='作品评分';