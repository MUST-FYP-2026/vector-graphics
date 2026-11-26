package com.svgplatform.modules.developer.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class OpenApiSvgToPngRequest {

    @NotBlank(message = "SVG 内容不能为空")
    private String svg;

    /** 导出倍率: 1, 2, 4 (默认 2) */
    private Integer scale = 2;
}
