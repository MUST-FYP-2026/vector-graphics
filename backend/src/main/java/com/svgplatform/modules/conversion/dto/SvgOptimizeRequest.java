package com.svgplatform.modules.conversion.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SvgOptimizeRequest {
    @NotBlank(message = "SVG 内容不能为空")
    private String svgContent;

    /** 浮点坐标保留小数位（0~4，默认 2） */
    @Min(0)
    @Max(4)
    private Integer precision = 2;

    /** 移除 XML 注释与编辑器元数据 */
    private Boolean removeCommentsAndMetadata = true;

    /** 缩短十六进制颜色与 rgb() */
    private Boolean shortenColors = true;

    /** 清理默认冗余属性（opacity="1" 等） */
    private Boolean removeDefaultAttrs = true;

    /** 移除空 <g> / <defs> 容器 */
    private Boolean removeEmptyContainers = true;

    /** 压缩多余空白与换行 */
    private Boolean minifyWhitespace = true;
}
