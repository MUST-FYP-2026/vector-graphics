package com.svgplatform.modules.file.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 保存 SVG 请求体。
 * <p>
 * 用于 SVG 编辑器把编辑后的 SVG 保存为新文件。
 */
@Data
public class SaveSvgRequest {

    /** 文件名（不含扩展名，会自动加 .svg） */
    @NotBlank(message = "文件名不能为空")
    @Size(max = 200, message = "文件名过长")
    private String name;

    /** SVG 完整内容 */
    @NotBlank(message = "SVG 内容不能为空")
    private String svgContent;
}