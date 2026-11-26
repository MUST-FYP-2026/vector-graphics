package com.svgplatform.modules.developer.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OpenApiVectorizeResponse {

    /** 转换生成的完整 SVG 源码 */
    private String svg;

    /** 图像宽度 */
    private Integer width;

    /** 图像高度 */
    private Integer height;

    /** 矢量路径数量 */
    private Integer pathCount;

    /** 矢量节点总数 */
    private Integer nodeCount;

    /** 转换耗时 (ms) */
    private Long processTimeMs;
}
