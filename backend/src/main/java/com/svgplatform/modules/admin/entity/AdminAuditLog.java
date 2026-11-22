package com.svgplatform.modules.admin.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 管理员操作审计日志实体（对应 admin_audit_logs 表）。
 */
@Data
@TableName("admin_audit_logs")
public class AdminAuditLog implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 操作管理员用户ID */
    private Long adminId;

    /** 操作管理员用户名快照 */
    private String adminUsername;

    /** 所属模块：USER / POST / COMMENT / REPORT / SENSITIVE / TAG / ANNOUNCEMENT / SYSTEM */
    private String module;

    /** 具体动作标识（如 USER_BAN, POST_DELETE, REPORT_RESOLVE_HIDE 等） */
    private String action;

    /** 操作对象类型：USER / POST / COMMENT / REPORT / SENSITIVE_WORD / TAG / ANNOUNCEMENT / FILE */
    private String targetType;

    /** 操作对象ID（可空） */
    private Long targetId;

    /** 操作对象可读摘要 */
    private String targetLabel;

    /** 操作详情或变更描述 */
    private String detail;

    /** 管理员请求IP地址 */
    private String ipAddress;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
