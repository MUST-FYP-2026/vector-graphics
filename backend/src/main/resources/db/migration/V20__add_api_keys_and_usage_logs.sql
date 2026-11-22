-- -------------------------------------------------------------
-- V20: 开放平台 API 密钥管理表 (api_keys) 与 调用审计日志表 (api_usage_logs)
-- -------------------------------------------------------------

CREATE TABLE IF NOT EXISTS api_keys (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL COMMENT '所属用户ID',
    name VARCHAR(64) NOT NULL COMMENT 'Key 名称/用途，如 生产微服务、自动化脚本',
    access_key VARCHAR(64) NOT NULL COMMENT '对外公开的 API Key (vg_live_...)',
    rate_limit_per_min INT NOT NULL DEFAULT 60 COMMENT '每分钟限流并发数',
    daily_quota INT NOT NULL DEFAULT 1000 COMMENT '每日调用额度上限',
    status VARCHAR(20) NOT NULL DEFAULT 'active' COMMENT '状态: active(正常) / revoked(已吊销) / disabled(已禁用)',
    total_calls BIGINT NOT NULL DEFAULT 0 COMMENT '累计调用次数',
    last_used_at DATETIME DEFAULT NULL COMMENT '最后调用时间',
    last_used_ip VARCHAR(64) DEFAULT NULL COMMENT '最后调用客户端IP',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_access_key (access_key),
    KEY idx_user_keys (user_id, status, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='开放平台 API 密钥管理表';

CREATE TABLE IF NOT EXISTS api_usage_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    api_key_id BIGINT NOT NULL COMMENT 'API Key ID',
    user_id BIGINT NOT NULL COMMENT '用户ID',
    endpoint VARCHAR(128) NOT NULL COMMENT '请求端点，如 /api/v1/vectorize',
    method VARCHAR(10) NOT NULL COMMENT '请求方法: GET / POST',
    status_code INT NOT NULL COMMENT 'HTTP 状态码: 200 / 400 / 401 / 403 / 429 / 500',
    process_time_ms BIGINT NOT NULL DEFAULT 0 COMMENT '处理耗时(毫秒)',
    client_ip VARCHAR(64) DEFAULT NULL COMMENT '客户端IP',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_key_created (api_key_id, created_at DESC),
    KEY idx_user_created (user_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='开放平台调用日志明细表';

-- 预置管理员默认开发者测试 API Key（方便初次沙盒体验）
INSERT INTO api_keys (user_id, name, access_key, rate_limit_per_min, daily_quota, status, total_calls, created_at)
SELECT 1, '默认沙盒体验密钥 (Sandbox Key)', 'vg_live_admin_sandbox_key_999999', 120, 5000, 'active', 0, NOW()
WHERE NOT EXISTS (SELECT 1 FROM api_keys LIMIT 1);
