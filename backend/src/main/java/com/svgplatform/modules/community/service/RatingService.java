package com.svgplatform.modules.community.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.modules.community.dto.RatingCreateRequest;
import com.svgplatform.modules.community.dto.RatingResponse;
import com.svgplatform.modules.community.dto.RatingStatsResponse;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.Rating;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.RatingMapper;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 评分业务逻辑。
 * <p>
 * 一个用户对一个作品只能评一次，重复提交会覆盖旧评分。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RatingService {

    private final RatingMapper ratingMapper;
    private final PostMapper postMapper;
    private final UserMapper userMapper;
    private final com.svgplatform.modules.notification.service.NotificationService notificationService;
    private final com.svgplatform.common.service.SensitiveWordService sensitiveWordService;

    /**
     * 提交或更新评分。
     */
    @Transactional
    public RatingResponse submit(Long userId, Long postId, RatingCreateRequest req) {
        // 校验作品存在
        Post post = postMapper.selectById(postId);
        if (post == null || !"normal".equals(post.getStatus())) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "作品不存在");
        }
        // 不能给自己的作品评分
        if (post.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "不能给自己的作品评分");
        }

        // 已有评分？
        Rating existing = ratingMapper.selectOne(
                new LambdaQueryWrapper<Rating>()
                        .eq(Rating::getPostId, postId)
                        .eq(Rating::getUserId, userId)
                        .last("LIMIT 1"));

        String recommend = req.getRecommend();
        if (recommend == null || recommend.isEmpty()) {
            recommend = "neutral";
        }

        String cleanContent = req.getContent() != null
                ? sensitiveWordService.validateAndClean(req.getContent().trim(), "评价内容")
                : null;

        Rating result;
        if (existing != null) {
            existing.setScore(req.getScore());
            existing.setRecommend(recommend);
            existing.setContent(cleanContent);
            ratingMapper.updateById(existing);
            result = existing;
        } else {
            Rating r = new Rating();
            r.setPostId(postId);
            r.setUserId(userId);
            r.setScore(req.getScore());
            r.setRecommend(recommend);
            r.setContent(cleanContent);
            ratingMapper.insert(r);
            result = r;
        }

        // 发送通知给作品作者
        String recommendLabel = switch (recommend != null ? recommend : "") {
            case "recommend" -> "推荐";
            case "not_recommend" -> "不推荐";
            default -> "一般";
        };
        String commentSnippet = req.getContent() != null && !req.getContent().trim().isEmpty()
                ? "：“" + (req.getContent().trim().length() > 60 ? req.getContent().trim().substring(0, 60) + "..." : req.getContent().trim()) + "”"
                : "";
        String notifContent = String.format("为你的作品《%s》评了 %d 分（%s）%s",
                post.getTitle(), req.getScore(), recommendLabel, commentSnippet);
        notificationService.sendNotification(
                post.getUserId(),
                userId,
                "RATING",
                "作品收到了新评价",
                notifContent,
                "POST",
                postId);

        return toResponse(result, userMapper.selectById(userId), userId);
    }

    /**
     * 删除自己的评分。
     */
    @Transactional
    public void delete(Long userId, Long postId) {
        Rating existing = ratingMapper.selectOne(
                new LambdaQueryWrapper<Rating>()
                        .eq(Rating::getPostId, postId)
                        .eq(Rating::getUserId, userId)
                        .last("LIMIT 1"));
        if (existing == null) return;
        ratingMapper.deleteById(existing.getId());
    }

    /**
     * 评分列表（按时间倒序）。
     */
    public List<RatingResponse> listByPost(Long currentUserIdOrNull, Long postId) {
        List<Rating> list = ratingMapper.selectList(
                new LambdaQueryWrapper<Rating>()
                        .eq(Rating::getPostId, postId)
                        .orderByDesc(Rating::getCreatedAt));
        if (list.isEmpty()) return List.of();

        Set<Long> userIds = list.stream().map(Rating::getUserId).collect(Collectors.toSet());
        Map<Long, User> userMap = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        return list.stream()
                .map(r -> toResponse(r, userMap.get(r.getUserId()), currentUserIdOrNull))
                .toList();
    }

    /**
     * 评分统计（平均分 + 分布 + 我的评分）。
     */
    public RatingStatsResponse stats(Long currentUserIdOrNull, Long postId) {
        List<Rating> list = ratingMapper.selectList(
                new LambdaQueryWrapper<Rating>().eq(Rating::getPostId, postId));

        RatingStatsResponse resp = new RatingStatsResponse();
        resp.setTotalCount((long) list.size());

        if (list.isEmpty()) {
            resp.setAverageScore(0.0);
            resp.setCommentCount(0L);
            resp.setDistribution(new LinkedHashMap<>());
            for (int i = 1; i <= 10; i++) resp.getDistribution().put(i, 0);
            Map<String, Integer> emptyRec = new LinkedHashMap<>();
            emptyRec.put("recommend", 0);
            emptyRec.put("neutral", 0);
            emptyRec.put("not_recommend", 0);
            resp.setRecommendStats(emptyRec);
        } else {
            double sum = list.stream().mapToInt(Rating::getScore).sum();
            double avg = sum / list.size();
            // 保留 1 位小数
            resp.setAverageScore(Math.round(avg * 10) / 10.0);

            long withComment = list.stream()
                    .filter(r -> r.getContent() != null && !r.getContent().trim().isEmpty())
                    .count();
            resp.setCommentCount(withComment);

            Map<Integer, Integer> dist = new LinkedHashMap<>();
            for (int i = 1; i <= 10; i++) dist.put(i, 0);
            for (Rating r : list) {
                dist.merge(r.getScore(), 1, Integer::sum);
            }
            resp.setDistribution(dist);

            // 推荐统计
            Map<String, Integer> recStats = new LinkedHashMap<>();
            recStats.put("recommend", 0);
            recStats.put("neutral", 0);
            recStats.put("not_recommend", 0);
            for (Rating r : list) {
                String rec = r.getRecommend();
                if (rec == null) rec = "neutral";
                recStats.merge(rec, 1, Integer::sum);
            }
            resp.setRecommendStats(recStats);
        }

        // 我的评分
        if (currentUserIdOrNull != null) {
            Rating mine = list.stream()
                    .filter(r -> r.getUserId().equals(currentUserIdOrNull))
                    .findFirst().orElse(null);
            if (mine != null) {
                resp.setMyRating(toResponse(mine,
                        userMapper.selectById(currentUserIdOrNull), currentUserIdOrNull));
            }
        }

        return resp;
    }

    // ==================== 内部 ====================

    private RatingResponse toResponse(Rating r, User author, Long currentUserIdOrNull) {
        RatingResponse resp = new RatingResponse();
        resp.setId(r.getId());
        resp.setPostId(r.getPostId());
        resp.setUserId(r.getUserId());
        resp.setScore(r.getScore());
        resp.setRecommend(r.getRecommend());
        resp.setContent(r.getContent());
        resp.setCreatedAt(r.getCreatedAt());
        resp.setUpdatedAt(r.getUpdatedAt());
        if (author != null) {
            resp.setUsername(author.getUsername());
            resp.setUserAvatar(author.getAvatarUrl());
        }
        resp.setMine(currentUserIdOrNull != null && currentUserIdOrNull.equals(r.getUserId()));
        return resp;
    }
}