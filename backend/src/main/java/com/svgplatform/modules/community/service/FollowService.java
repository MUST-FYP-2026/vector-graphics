package com.svgplatform.modules.community.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.community.dto.FollowStatusResponse;
import com.svgplatform.modules.community.dto.FollowUserResponse;
import com.svgplatform.modules.community.dto.PostResponse;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.UserFollow;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.UserFollowMapper;
import com.svgplatform.modules.notification.service.NotificationService;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 创作者关注/粉丝体系与关注动态流服务。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class FollowService {

    private static final int MAX_PAGE_SIZE = 60;

    private final UserFollowMapper userFollowMapper;
    private final UserMapper userMapper;
    private final PostMapper postMapper;
    private final PostService postService;
    private final NotificationService notificationService;

    /**
     * 关注创作者。
     */
    @Transactional
    public FollowStatusResponse follow(Long currentUserId, Long targetUserId) {
        if (currentUserId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "请先登录");
        }
        if (currentUserId.equals(targetUserId)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "不能关注自己");
        }

        User target = userMapper.selectById(targetUserId);
        if (target == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "用户不存在");
        }

        Long existing = userFollowMapper.selectCount(
                new LambdaQueryWrapper<UserFollow>()
                        .eq(UserFollow::getFollowerId, currentUserId)
                        .eq(UserFollow::getFollowingId, targetUserId)
        );
        if (existing == null || existing == 0) {
            UserFollow uf = new UserFollow();
            uf.setFollowerId(currentUserId);
            uf.setFollowingId(targetUserId);
            userFollowMapper.insert(uf);

            // 发送被关注通知（targetType=USER, targetId=currentUserId 方便跳转关注者主页）
            notificationService.sendNotification(
                    targetUserId,
                    currentUserId,
                    "FOLLOW",
                    "新增了一位粉丝",
                    "关注了你，期待你发布更多优秀矢量作品",
                    "USER",
                    currentUserId
            );
        }

        return getStatus(currentUserId, targetUserId);
    }

    /**
     * 取消关注创作者。
     */
    @Transactional
    public FollowStatusResponse unfollow(Long currentUserId, Long targetUserId) {
        if (currentUserId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "请先登录");
        }
        userFollowMapper.delete(
                new LambdaQueryWrapper<UserFollow>()
                        .eq(UserFollow::getFollowerId, currentUserId)
                        .eq(UserFollow::getFollowingId, targetUserId)
        );
        return getStatus(currentUserId, targetUserId);
    }

    /**
     * 获取当前用户对目标用户的关注状态以及目标用户的关注/粉丝总数。
     */
    public FollowStatusResponse getStatus(Long currentUserId, Long targetUserId) {
        FollowStatusResponse resp = new FollowStatusResponse();

        Long followerCount = userFollowMapper.selectCount(
                new LambdaQueryWrapper<UserFollow>().eq(UserFollow::getFollowingId, targetUserId)
        );
        Long followingCount = userFollowMapper.selectCount(
                new LambdaQueryWrapper<UserFollow>().eq(UserFollow::getFollowerId, targetUserId)
        );
        resp.setFollowerCount(followerCount != null ? followerCount : 0L);
        resp.setFollowingCount(followingCount != null ? followingCount : 0L);

        if (currentUserId != null && !currentUserId.equals(targetUserId)) {
            Long isFollowing = userFollowMapper.selectCount(
                    new LambdaQueryWrapper<UserFollow>()
                            .eq(UserFollow::getFollowerId, currentUserId)
                            .eq(UserFollow::getFollowingId, targetUserId)
            );
            Long isFollowedBy = userFollowMapper.selectCount(
                    new LambdaQueryWrapper<UserFollow>()
                            .eq(UserFollow::getFollowerId, targetUserId)
                            .eq(UserFollow::getFollowingId, currentUserId)
            );
            resp.setFollowing(isFollowing != null && isFollowing > 0);
            resp.setFollowedBy(isFollowedBy != null && isFollowedBy > 0);
        }

        return resp;
    }

    /**
     * 查询某用户的粉丝列表。
     */
    public PageResponse<FollowUserResponse> listFollowers(Long currentUserId, Long targetUserId, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE_SIZE);

        Page<UserFollow> pager = new Page<>(p, s);
        Page<UserFollow> result = userFollowMapper.selectPage(
                pager,
                new LambdaQueryWrapper<UserFollow>()
                        .eq(UserFollow::getFollowingId, targetUserId)
                        .orderByDesc(UserFollow::getCreatedAt)
        );

        List<UserFollow> records = result.getRecords();
        if (records.isEmpty()) {
            return PageResponse.of(List.of(), result.getTotal(), p, s);
        }

        List<Long> userIds = records.stream().map(UserFollow::getFollowerId).toList();
        return PageResponse.of(buildFollowUserList(currentUserId, records, userIds, true), result.getTotal(), p, s);
    }

    /**
     * 查询某用户正在关注的创作者列表。
     */
    public PageResponse<FollowUserResponse> listFollowing(Long currentUserId, Long targetUserId, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE_SIZE);

        Page<UserFollow> pager = new Page<>(p, s);
        Page<UserFollow> result = userFollowMapper.selectPage(
                pager,
                new LambdaQueryWrapper<UserFollow>()
                        .eq(UserFollow::getFollowerId, targetUserId)
                        .orderByDesc(UserFollow::getCreatedAt)
        );

        List<UserFollow> records = result.getRecords();
        if (records.isEmpty()) {
            return PageResponse.of(List.of(), result.getTotal(), p, s);
        }

        List<Long> userIds = records.stream().map(UserFollow::getFollowingId).toList();
        return PageResponse.of(buildFollowUserList(currentUserId, records, userIds, false), result.getTotal(), p, s);
    }

    /**
     * 查询当前登录用户的「关注动态」作品流（所关注创作者发布的最新作品）。
     */
    public PageResponse<PostResponse> listFollowingFeed(Long currentUserId, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE_SIZE);

        if (currentUserId == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "请先登录");
        }

        List<UserFollow> follows = userFollowMapper.selectList(
                new LambdaQueryWrapper<UserFollow>().eq(UserFollow::getFollowerId, currentUserId)
        );
        if (follows.isEmpty()) {
            return PageResponse.of(List.of(), 0, p, s);
        }

        List<Long> followingIds = follows.stream().map(UserFollow::getFollowingId).distinct().toList();
        Page<Post> pager = new Page<>(p, s);
        Page<Post> postPage = postMapper.selectPage(
                pager,
                new LambdaQueryWrapper<Post>()
                        .eq(Post::getStatus, "normal")
                        .in(Post::getUserId, followingIds)
                        .orderByDesc(Post::getCreatedAt)
        );

        return PageResponse.of(
                postService.enrichList(postPage.getRecords()),
                postPage.getTotal(),
                p,
                s
        );
    }

    private List<FollowUserResponse> buildFollowUserList(
            Long currentUserId,
            List<UserFollow> records,
            List<Long> userIds,
            boolean isFollowersQuery
    ) {
        Map<Long, User> userMap = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        Set<Long> myFollowingIds = new HashSet<>();
        Set<Long> myFollowerIds = new HashSet<>();
        if (currentUserId != null && !userIds.isEmpty()) {
            myFollowingIds = userFollowMapper.selectList(
                    new LambdaQueryWrapper<UserFollow>()
                            .eq(UserFollow::getFollowerId, currentUserId)
                            .in(UserFollow::getFollowingId, userIds)
            ).stream().map(UserFollow::getFollowingId).collect(Collectors.toSet());

            myFollowerIds = userFollowMapper.selectList(
                    new LambdaQueryWrapper<UserFollow>()
                            .eq(UserFollow::getFollowingId, currentUserId)
                            .in(UserFollow::getFollowerId, userIds)
            ).stream().map(UserFollow::getFollowerId).collect(Collectors.toSet());
        }

        List<FollowUserResponse> list = new ArrayList<>(records.size());
        for (UserFollow uf : records) {
            Long uid = isFollowersQuery ? uf.getFollowerId() : uf.getFollowingId();
            User u = userMap.get(uid);
            if (u == null) continue;
            FollowUserResponse dto = new FollowUserResponse();
            dto.setId(u.getId());
            dto.setUsername(u.getUsername());
            dto.setAvatarUrl(u.getAvatarUrl());
            dto.setBio(u.getBio());
            dto.setRole(u.getRole());
            dto.setFollowedAt(uf.getCreatedAt());
            dto.setFollowing(myFollowingIds.contains(uid));
            dto.setFollowedBy(myFollowerIds.contains(uid));
            list.add(dto);
        }
        return list;
    }
}
