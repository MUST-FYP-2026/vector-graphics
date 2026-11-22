package com.svgplatform.modules.community.controller;

import com.svgplatform.common.annotation.RateLimit;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.community.dto.FollowStatusResponse;
import com.svgplatform.modules.community.dto.FollowUserResponse;
import com.svgplatform.modules.community.dto.PostResponse;
import com.svgplatform.modules.community.service.FollowService;
import com.svgplatform.security.SecurityUtils;
import com.svgplatform.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

/**
 * 社区创作者关注/粉丝体系与关注动态流控制器。
 */
@RestController
@RequestMapping("/api/community/follows")
@RequiredArgsConstructor
public class FollowController {

    private final FollowService followService;

    /**
     * 关注指定创作者。
     */
    @RateLimit(dimension = RateLimit.Dimension.USER, key = "follow", limit = 60, windowSeconds = 60)
    @PostMapping("/{targetUserId}")
    public ApiResponse<FollowStatusResponse> follow(@PathVariable("targetUserId") Long targetUserId) {
        return ApiResponse.success(followService.follow(SecurityUtils.currentUserId(), targetUserId));
    }

    /**
     * 取消关注指定创作者。
     */
    @RateLimit(dimension = RateLimit.Dimension.USER, key = "unfollow", limit = 60, windowSeconds = 60)
    @DeleteMapping("/{targetUserId}")
    public ApiResponse<FollowStatusResponse> unfollow(@PathVariable("targetUserId") Long targetUserId) {
        return ApiResponse.success(followService.unfollow(SecurityUtils.currentUserId(), targetUserId));
    }

    /**
     * 查询某创作者的关注状态与关注/粉丝计数（未登录也可访问）。
     */
    @GetMapping("/status/{targetUserId}")
    public ApiResponse<FollowStatusResponse> getStatus(@PathVariable("targetUserId") Long targetUserId) {
        return ApiResponse.success(followService.getStatus(currentUserIdOrNull(), targetUserId));
    }

    /**
     * 查询某创作者的粉丝列表（公开接口）。
     */
    @GetMapping("/{userId}/followers")
    public ApiResponse<PageResponse<FollowUserResponse>> listFollowers(
            @PathVariable("userId") Long userId,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size
    ) {
        return ApiResponse.success(followService.listFollowers(currentUserIdOrNull(), userId, page, size));
    }

    /**
     * 查询某创作者正在关注的用户列表（公开接口）。
     */
    @GetMapping("/{userId}/following")
    public ApiResponse<PageResponse<FollowUserResponse>> listFollowing(
            @PathVariable("userId") Long userId,
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "20") int size
    ) {
        return ApiResponse.success(followService.listFollowing(currentUserIdOrNull(), userId, page, size));
    }

    /**
     * 查询当前登录用户的「关注动态」作品流。
     */
    @GetMapping("/feed")
    public ApiResponse<PageResponse<PostResponse>> listFollowingFeed(
            @RequestParam(value = "page", required = false, defaultValue = "1") int page,
            @RequestParam(value = "size", required = false, defaultValue = "24") int size
    ) {
        return ApiResponse.success(followService.listFollowingFeed(SecurityUtils.currentUserId(), page, size));
    }

    private Long currentUserIdOrNull() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth == null || !auth.isAuthenticated()) return null;
            Object principal = auth.getPrincipal();
            if (principal instanceof UserPrincipal up) return up.getId();
            return null;
        } catch (Exception e) {
            return null;
        }
    }
}
