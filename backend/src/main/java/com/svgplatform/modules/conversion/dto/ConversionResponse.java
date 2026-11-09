package com.svgplatform.modules.conversion.dto;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

@Data
public class ConversionResponse implements Serializable {
    private Long id;
    private Long fileId;
    private String sourceFormat;
    private String targetFormat;
    private String status;
    private String paramsJson;
    private String resultUrl;
    private String errorMessage;
    private Integer width;
    private Integer height;
    private Long processTimeMs;
    private Long fileSize;
    private LocalDateTime createdAt;
    private LocalDateTime finishedAt;

    // 补充给前端参数面板的统计字段
    private Integer width;
    private Integer height;
    private Long fileSize;
    private Long processTimeMs;
    private Integer pathCount;
    private Integer nodeCount;
    private Integer colorCount;
}