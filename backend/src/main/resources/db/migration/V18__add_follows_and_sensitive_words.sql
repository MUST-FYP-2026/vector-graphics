-- -------------------------------------------------------------
-- V18: 创作者关注/粉丝体系 (user_follows) 与敏感词库 (sensitive_words)
-- -------------------------------------------------------------

CREATE TABLE IF NOT EXISTS user_follows (
    id BIGINT NOT NULL AUTO_INCREMENT,
    follower_id BIGINT NOT NULL COMMENT '关注者用户ID',
    following_id BIGINT NOT NULL COMMENT '被关注的创作者用户ID',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_follower_following (follower_id, following_id),
    KEY idx_following_created (following_id, created_at DESC),
    KEY idx_follower_created (follower_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户关注关系表';

CREATE TABLE IF NOT EXISTS sensitive_words (
    id BIGINT NOT NULL AUTO_INCREMENT,
    word VARCHAR(64) NOT NULL COMMENT '敏感词文本',
    category VARCHAR(32) NOT NULL DEFAULT 'other' COMMENT '分类: abuse(辱骂攻击)/ad(垃圾广告)/porn(低俗色情)/contraband(违禁品)/other(其他)',
    strategy VARCHAR(16) NOT NULL DEFAULT 'REJECT' COMMENT '处置策略: REJECT(拦截报错) / REPLACE(自动脱敏为***)',
    enabled TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0禁用',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_sensitive_word (word),
    KEY idx_sensitive_enabled (enabled, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='敏感词库表';

-- 初始化默认敏感词种子数据
INSERT IGNORE INTO sensitive_words (word, category, strategy, enabled) VALUES
    ('代开发票', 'ad', 'REJECT', 1),
    ('刷单兼职', 'ad', 'REJECT', 1),
    ('免费领钱', 'ad', 'REPLACE', 1),
    ('加微信号', 'ad', 'REPLACE', 1),
    ('赌博网站', 'contraband', 'REJECT', 1),
    ('网络博彩', 'contraband', 'REJECT', 1),
    ('外挂辅助', 'contraband', 'REJECT', 1),
    ('盗版破解', 'contraband', 'REPLACE', 1),
    ('色情视频', 'porn', 'REJECT', 1),
    ('成人网站', 'porn', 'REJECT', 1),
    ('傻逼', 'abuse', 'REPLACE', 1),
    ('脑残', 'abuse', 'REPLACE', 1),
    ('垃圾废物', 'abuse', 'REPLACE', 1),
    ('滚蛋', 'abuse', 'REPLACE', 1);
