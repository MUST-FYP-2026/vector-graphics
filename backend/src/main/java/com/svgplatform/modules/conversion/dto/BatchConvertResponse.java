package com.svgplatform.modules.conversion.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class BatchConvertResponse {
    private String batchId;
    private int total;
    private int accepted;
    private int failed;
    private List<BatchConvertItemResponse> items = new ArrayList<>();
}
