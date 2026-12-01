package com.svgplatform.modules.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 管理员处理举报请求 DTO。
 */
@Data
public class AdminReportHandleRequest {

    /**
     * 处理动作：
     * - resolve_hide: 判定违规并隐藏目标内容
     * - resolve_delete: 判定违规并删除目标内容
     * - reject: 驳回举报（内容保持正常）
     */
    @NotBlank(message = "处理动作不能为空")
    private String action;

    /** 管理员处理备注（可选，会附带在系统通知中） */
    @Size(max = 200, message = "处理备注最多 200 个字符")
    private String note;
}
