package com.svgplatform.modules.admin.dto;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 管理员操作审计日志响应 DTO。
 */
@Data
public class AdminAuditLogResponse {

    private Long id;
    private Long adminId;
    private String adminUsername;
    private String adminAvatar;
    private String module;
    private String action;
    private String targetType;
    private Long targetId;
    private String targetLabel;
    private String detail;
    private String ipAddress;
    private LocalDateTime createdAt;
}
