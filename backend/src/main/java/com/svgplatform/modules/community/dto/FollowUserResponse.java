package com.svgplatform.modules.community.dto;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 粉丝/关注列表中的用户信息项。
 */
@Data
public class FollowUserResponse implements Serializable {

    private Long id;
    private String username;
    private String avatarUrl;
    private String bio;
    private String role;
    private LocalDateTime followedAt;

    /** 当前登录用户是否已关注该用户 */
    private boolean following;

    /** 该用户是否关注了当前登录用户 */
    private boolean followedBy;
}
