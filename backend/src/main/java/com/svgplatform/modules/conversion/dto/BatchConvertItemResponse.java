package com.svgplatform.modules.conversion.dto;

import lombok.Data;

@Data
public class BatchConvertItemResponse {
    private int index;
    private String originalName;
    private Long fileId;
    private Long conversionId;
    private String taskId;
    private String status;
    private String originalUrl;
    private String errorMessage;
}
