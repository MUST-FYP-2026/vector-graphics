package com.svgplatform.modules.conversion.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class BatchZipRequest {
    @NotEmpty(message = "fileIds 不能为空")
    @Size(max = 50, message = "单次最多打包 50 个文件")
    private List<Long> fileIds;

    private String zipName;
}
