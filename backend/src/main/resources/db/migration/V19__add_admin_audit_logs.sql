-- -------------------------------------------------------------
-- V19: 管理员操作审计日志表 (admin_audit_logs)
-- -------------------------------------------------------------

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    admin_id BIGINT NOT NULL COMMENT '操作管理员用户ID',
    admin_username VARCHAR(64) NOT NULL DEFAULT '' COMMENT '操作管理员用户名快照',
    module VARCHAR(32) NOT NULL COMMENT '所属模块: USER / POST / COMMENT / REPORT / SENSITIVE / TAG / ANNOUNCEMENT / SYSTEM',
    action VARCHAR(64) NOT NULL COMMENT '动作标识: USER_BAN / USER_UNBAN / USER_DELETE / POST_HIDE / POST_RESTORE / POST_DELETE / COMMENT_HIDE / COMMENT_RESTORE / COMMENT_DELETE / REPORT_RESOLVE_HIDE / REPORT_RESOLVE_DELETE / REPORT_REJECT / REPORT_DELETE / SENSITIVE_ADD / SENSITIVE_UPDATE / SENSITIVE_DELETE / TAG_CREATE / TAG_UPDATE / TAG_DELETE / POST_TAG_ADD / POST_TAG_REMOVE / ANNOUNCEMENT_UPDATE / FILE_MAINTENANCE',
    target_type VARCHAR(32) DEFAULT NULL COMMENT '操作对象类型: USER / POST / COMMENT / REPORT / SENSITIVE_WORD / TAG / ANNOUNCEMENT / FILE',
    target_id BIGINT DEFAULT NULL COMMENT '操作对象ID（可空）',
    target_label VARCHAR(255) DEFAULT NULL COMMENT '操作对象可读摘要',
    detail VARCHAR(1000) DEFAULT NULL COMMENT '操作详情或变更描述',
    ip_address VARCHAR(64) DEFAULT NULL COMMENT '管理员请求IP地址',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_audit_module_created (module, created_at DESC),
    KEY idx_audit_action_created (action, created_at DESC),
    KEY idx_audit_admin_created (admin_id, created_at DESC),
    KEY idx_audit_created (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员操作审计日志表';

-- 初始化系统基线审计日志
INSERT INTO admin_audit_logs (admin_id, admin_username, module, action, target_type, target_id, target_label, detail, ip_address, created_at)
SELECT 1, 'admin', 'SYSTEM', 'SYSTEM_INIT', 'SYSTEM', 1, '安全审计中心', '启用管理员操作审计日志（Audit Logs）模块，全量记录后台治理行为', '127.0.0.1', NOW()
WHERE NOT EXISTS (SELECT 1 FROM admin_audit_logs LIMIT 1);

INSERT INTO admin_audit_logs (admin_id, admin_username, module, action, target_type, target_id, target_label, detail, ip_address, created_at)
SELECT 1, 'admin', 'SENSITIVE', 'SENSITIVE_ADD', 'SENSITIVE_WORD', NULL, '默认合规词库（14条）', '初始化 DFA 敏感词引擎默认种子词库（涵盖广告、违禁、色情、辱骂 4 大分类）', '127.0.0.1', NOW()
WHERE (SELECT COUNT(*) FROM admin_audit_logs) <= 1;
