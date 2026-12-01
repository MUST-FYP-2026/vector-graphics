package com.svgplatform.modules.community.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 提交举报请求 DTO。
 */
@Data
public class ReportCreateRequest {

    /** 举报目标类型：POST / COMMENT */
    @NotBlank(message = "举报目标类型不能为空")
    private String targetType;

    /** 举报目标 ID */
    @NotNull(message = "举报目标 ID 不能为空")
    private Long targetId;

    /** 举报原因说明 */
    @NotBlank(message = "举报原因不能为空")
    @Size(max = 500, message = "举报原因最多 500 个字符")
    private String reason;
}
