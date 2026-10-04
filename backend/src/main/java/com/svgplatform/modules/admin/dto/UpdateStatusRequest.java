package com.svgplatform.modules.admin.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.io.Serializable;

@Data
public class UpdateStatusRequest implements Serializable {

    /** active / disabled */
    @NotBlank(message = "状态不能为空")
    private String status;
}