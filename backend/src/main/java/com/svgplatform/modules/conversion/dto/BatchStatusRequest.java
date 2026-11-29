package com.svgplatform.modules.conversion.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class BatchStatusRequest {
    @NotEmpty(message = "conversionIds 不能为空")
    @Size(max = 50, message = "单次最多查询 50 条转换记录")
    private List<Long> conversionIds;
}
