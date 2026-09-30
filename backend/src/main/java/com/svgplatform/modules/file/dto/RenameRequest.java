package com.svgplatform.modules.file.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 重命名文件请求体。
 */
@Data
public class RenameRequest {

    @NotBlank(message = "文件名不能为空")
    @Size(max = 200, message = "文件名过长")
    private String name;
}