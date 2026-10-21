package com.svgplatform.modules.conversion.dto;

import lombok.Data;

@Data
public class ConvertResponse {
    private Long conversionId;
    private Long fileId;
    private String status;
    private String svgUrl;
    private String originalUrl;
    private Integer width;
    private Integer height;
    private String message;
    
    // 新增的统计字段
    private long fileSize;
    private long processTimeMs;
    private int pathCount;
    private int nodeCount;
    private int colorCount;
}
