package com.svgplatform.modules.developer.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 开放平台 API 密钥实体。
 */
@Data
@TableName("api_keys")
public class ApiKey {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** Key 名称或用途，如 "生产微服务"、"自动化脚本" */
    private String name;

    /** 对外调用的凭据 (如 vg_live_...) */
    private String accessKey;

    /** 每分钟并发请求数上限 */
    private Integer rateLimitPerMin;

    /** 每日调用额度上限 */
    private Integer dailyQuota;

    /** 状态: active / revoked / disabled */
    private String status;

    /** 累计调用总次数 */
    private Long totalCalls;

    /** 最后调用时间 */
    private LocalDateTime lastUsedAt;

    /** 最后调用来源 IP */
    private String lastUsedIp;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
