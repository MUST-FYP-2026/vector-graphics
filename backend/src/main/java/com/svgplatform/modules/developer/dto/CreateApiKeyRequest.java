package com.svgplatform.modules.developer.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateApiKeyRequest {

    @NotBlank(message = "Key 名称不能为空")
    @Size(max = 64, message = "Key 名称最多 64 个字符")
    private String name;

    /** 可选自定义并发限制（默认 60/min，上限 300） */
    private Integer rateLimitPerMin;

    /** 可选自定义每日调用额度（默认 1000/天，上限 10000） */
    private Integer dailyQuota;
}
