-- -------------------------------------------------------------
-- V16: 支持作品二次创作（Fork / Remix）与关联溯源
-- -------------------------------------------------------------

ALTER TABLE posts
    ADD COLUMN fork_from_post_id BIGINT DEFAULT NULL COMMENT '来源作品ID（二次创作）' AFTER user_id;

CREATE INDEX idx_posts_fork_from ON posts (fork_from_post_id);
