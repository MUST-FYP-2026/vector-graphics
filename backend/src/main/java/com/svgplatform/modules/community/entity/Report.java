package com.svgplatform.modules.community.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 举报记录实体，对应 reports 表。
 */
@Data
@TableName("reports")
public class Report implements Serializable {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 举报人用户 ID */
    private Long reporterId;

    /** 举报目标类型：POST / COMMENT */
    private String targetType;

    /** 举报目标 ID（作品 ID 或评论 ID） */
    private Long targetId;

    /** 举报原因（含分类与详细说明） */
    private String reason;

    /** 处理状态：pending（待处理）/ resolved（已违规处理）/ rejected（已驳回） */
    private String status;

    /** 创建时间 */
    private LocalDateTime createdAt;
}
