package com.svgplatform.modules.file.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class BatchCommitRequest {
    @NotEmpty(message = "文件 ID 列表不能为空")
    @Size(max = 50, message = "单次最多批量保存 50 个文件")
    private List<Long> ids;
}
