package com.svgplatform.modules.community.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 作品评分实体。
 * <p>
 * 一个用户对一个作品只能评一次（唯一索引 post_id + user_id）。
 * score 范围 1-10，recommend 是"推荐/中立/不推荐"。
 */
@Data
@TableName("ratings")
public class Rating implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long postId;
    private Long userId;

    /** 分数 1-10 */
    private Integer score;

    /** 推荐程度：recommend / neutral / not_recommend */
    private String recommend;

    /** 简评 */
    private String content;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}