-- V8: 站点配置（key-value 通用表）
CREATE TABLE site_config (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    config_key   VARCHAR(64)  NOT NULL COMMENT '配置键',
    config_value TEXT         NULL     COMMENT '配置值（JSON 字符串）',
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_site_config_key (config_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='站点配置';

-- 初始化公告默认值
INSERT INTO site_config (config_key, config_value) VALUES
('announcement', '{"title":"平台公告与更新日志","content":"欢迎来到 Vector Graphics 社区！新功能上线：社区模块全面开放，支持作品发布、点赞、收藏、评论、标签筛选和热度排行。","bgColor":"#1a1c20","textColor":"#ffffff"}');