package com.svgplatform.modules.community.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.List;
import java.util.Map;

/**
 * 评分统计响应体。
 */
@Data
public class RatingStatsResponse implements Serializable {

    /** 平均分（保留一位小数） */
    private Double averageScore;

    /** 评分总人数 */
    private Long totalCount;

    /** 有简评的人数 */
    private Long commentCount;

    /** 分数分布：key = 分数（1-10），value = 人数 */
    private Map<Integer, Integer> distribution;

    /** 当前用户的评分（未评过为 null） */
    private RatingResponse myRating;

    /** 推荐统计：recommend / neutral / not_recommend 各多少人 */
    private Map<String, Integer> recommendStats;
}