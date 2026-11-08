package com.svgplatform.modules.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.admin.dto.AdminCommentResponse;
import com.svgplatform.modules.community.entity.Comment;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.repository.CommentMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import com.svgplatform.common.constant.CacheNames;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminCommentService {

    private final CommentMapper commentMapper;
    private final PostMapper postMapper;
    private final UserMapper userMapper;
    private final AdminAuditLogService auditLogService;

    public PageResponse<AdminCommentResponse> list(String keyword, String status, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), 100);

        LambdaQueryWrapper<Comment> qw = new LambdaQueryWrapper<>();
        if (keyword != null && !keyword.trim().isEmpty()) {
            qw.like(Comment::getContent, keyword.trim());
        }
        // 默认只查 normal
        if (status != null && !status.isEmpty() && !"all".equals(status)) {
            qw.eq(Comment::getStatus, status);
        } else if (status == null || status.isEmpty()) {
            qw.eq(Comment::getStatus, "normal");
        }
        qw.orderByDesc(Comment::getCreatedAt);

        Page<Comment> pager = new Page<>(p, s);
        Page<Comment> result = commentMapper.selectPage(pager, qw);

        List<Comment> comments = result.getRecords();
        if (comments.isEmpty()) {
            return PageResponse.of(List.of(), 0, p, s);
        }

        Set<Long> userIds = comments.stream().map(Comment::getUserId).collect(Collectors.toSet());
        Map<Long, User> userMap = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        Set<Long> postIds = comments.stream().map(Comment::getPostId).collect(Collectors.toSet());
        Map<Long, Post> postMap = postMapper.selectBatchIds(postIds).stream()
                .collect(Collectors.toMap(Post::getId, x -> x));

        List<AdminCommentResponse> items = comments.stream().map(c -> {
            AdminCommentResponse r = new AdminCommentResponse();
            r.setId(c.getId());
            r.setPostId(c.getPostId());
            r.setUserId(c.getUserId());
            r.setParentId(c.getParentId());
            r.setContent(c.getContent());
            r.setStatus(c.getStatus());
            r.setCreatedAt(c.getCreatedAt());
            User author = userMap.get(c.getUserId());
            if (author != null) {
                r.setUsername(author.getUsername());
                r.setUserAvatar(author.getAvatarUrl());
            }
            Post post = postMap.get(c.getPostId());
            if (post != null) {
                r.setPostTitle(post.getTitle());
            }
            return r;
        }).toList();

        return PageResponse.of(items, result.getTotal(), p, s);
    }

    @Transactional
    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, CacheNames.STATS_OVERVIEW }, allEntries = true)
    public void updateStatus(Long commentId, String newStatus) {
        if (!Arrays.asList("normal", "hidden").contains(newStatus)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "状态只能是 normal / hidden");
        }
        Comment comment = commentMapper.selectById(commentId);
        if (comment == null) throw new BusinessException(ErrorCode.NOT_FOUND, "评论不存在");
        comment.setStatus(newStatus);
        commentMapper.updateById(comment);

        String snippet = comment.getContent() != null && comment.getContent().length() > 36
                ? comment.getContent().substring(0, 36) + "..."
                : comment.getContent();
        boolean isHide = "hidden".equals(newStatus);
        auditLogService.record(
                "COMMENT",
                isHide ? "COMMENT_HIDE" : "COMMENT_RESTORE",
                "COMMENT",
                commentId,
                "评论 #" + commentId + "「" + snippet + "」",
                (isHide ? "隐藏违规评论" : "恢复显示评论") + "（所属作品 #" + comment.getPostId() + "）"
        );
    }

    /** 真删除 */
    @Transactional
    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, CacheNames.STATS_OVERVIEW }, allEntries = true)
    public void delete(Long commentId) {
        Comment comment = commentMapper.selectById(commentId);
        if (comment == null) throw new BusinessException(ErrorCode.NOT_FOUND, "评论不存在");

        Long postId = comment.getPostId();
        String snippet = comment.getContent() != null && comment.getContent().length() > 36
                ? comment.getContent().substring(0, 36) + "..."
                : comment.getContent();

        // 帖子评论数 -1
        postMapper.update(null,
                new LambdaUpdateWrapper<Post>()
                        .eq(Post::getId, postId)
                        .setSql("comment_count = GREATEST(comment_count - 1, 0)"));

        commentMapper.deleteById(commentId);
        log.info("管理员真删除评论 {}", commentId);

        auditLogService.record(
                "COMMENT",
                "COMMENT_DELETE",
                "COMMENT",
                commentId,
                "评论 #" + commentId + "「" + snippet + "」",
                "永久删除评论并扣减作品 #" + postId + " 评论计数"
        );
    }
}