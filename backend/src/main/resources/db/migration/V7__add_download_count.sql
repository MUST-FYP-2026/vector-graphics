-- V7: 作品下载次数统计
ALTER TABLE posts
    ADD COLUMN download_count INT NOT NULL DEFAULT 0 COMMENT '下载次数' AFTER view_count;