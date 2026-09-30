package com.svgplatform.modules.file.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 提交 temp 文件为正式文件的请求体。
 * name 可选，传入则同时更新文件名。
 */
@Data
public class CommitRequest {

    /** 新的文件名（含扩展名），可空 */
    @Size(max = 200, message = "文件名过长")
    private String name;
}