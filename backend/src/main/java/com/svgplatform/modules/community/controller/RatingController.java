package com.svgplatform.modules.community.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.community.dto.RatingCreateRequest;
import com.svgplatform.modules.community.dto.RatingResponse;
import com.svgplatform.modules.community.dto.RatingStatsResponse;
import com.svgplatform.modules.community.service.RatingService;
import com.svgplatform.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 作品评分接口。
 * <p>
 * 列表和统计公开；提交和删除需登录。
 */
@RestController
@RequestMapping("/api/community/posts/{postId}/ratings")
@RequiredArgsConstructor
public class RatingController {

    private final RatingService ratingService;

    /** 提交或更新评分 */
    @PostMapping
    public ApiResponse<RatingResponse> submit(
            @PathVariable("postId") Long postId,
            @Valid @RequestBody RatingCreateRequest req) {
        return ApiResponse.success(
                ratingService.submit(SecurityUtils.currentUserId(), postId, req));
    }

    /** 删除自己的评分 */
    @DeleteMapping("/me")
    public ApiResponse<Void> deleteMine(@PathVariable("postId") Long postId) {
        ratingService.delete(SecurityUtils.currentUserId(), postId);
        return ApiResponse.success();
    }

    /** 评分列表 */
    @GetMapping
    public ApiResponse<List<RatingResponse>> list(@PathVariable("postId") Long postId) {
        return ApiResponse.success(ratingService.listByPost(currentUserIdOrNull(), postId));
    }

    /** 评分统计 */
    @GetMapping("/stats")
    public ApiResponse<RatingStatsResponse> stats(@PathVariable("postId") Long postId) {
        return ApiResponse.success(ratingService.stats(currentUserIdOrNull(), postId));
    }

    /** 尝试取当前登录用户 ID；未登录返回 null */
    private Long currentUserIdOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) return null;
        Object principal = auth.getPrincipal();
        if (principal instanceof com.svgplatform.security.UserPrincipal p) {
            return p.getId();
        }
        return null;
    }
}