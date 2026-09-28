package com.svgplatform.modules.community.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.io.Serializable;

/**
 * 提交评分的请求体。
 */
@Data
public class RatingCreateRequest implements Serializable {

    /** 分数 1-10 */
    @NotNull(message = "请打分")
    @Min(value = 1, message = "分数至少 1")
    @Max(value = 10, message = "分数最多 10")
    private Integer score;

    /** 推荐程度：recommend / neutral / not_recommend */
    @Size(max = 16)
    private String recommend;

    /** 简评，可为空 */
    @Size(max = 1314, message = "简评最多 1314 字")
    private String content;
}