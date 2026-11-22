package com.svgplatform.modules.community.dto;

import lombok.Data;

import java.io.Serializable;

/**
 * 创作者关注状态与计数响应。
 */
@Data
public class FollowStatusResponse implements Serializable {

    /** 当前登录用户是否已关注目标用户 */
    private boolean following;

    /** 目标用户是否也关注了当前登录用户（互相关注） */
    private boolean followedBy;

    /** 目标用户的粉丝总数 */
    private long followerCount;

    /** 目标用户关注的人总数 */
    private long followingCount;
}
