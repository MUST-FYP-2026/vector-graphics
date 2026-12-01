package com.svgplatform.modules.admin.service;

import com.svgplatform.common.constant.CacheNames;
import org.springframework.cache.annotation.CacheEvict;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.community.converter.PostConverter;
import com.svgplatform.modules.community.dto.PostResponse;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.PostFile;
import com.svgplatform.modules.community.entity.PostTag;
import com.svgplatform.modules.community.entity.Tag;
import com.svgplatform.modules.community.repository.PostFileMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.CommentMapper;
import com.svgplatform.modules.community.repository.PostTagMapper;
import com.svgplatform.modules.community.repository.TagMapper;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * 管理员 - 作品管理。
 * <p>
 * 默认只列 normal；可通过 status 参数查询 hidden / deleted / all。
 * 支持真删除（物理删除 + 清理关联 + 标签统计 -1）。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminPostService {

    private final PostMapper postMapper;
    private final PostFileMapper postFileMapper;
    private final PostTagMapper postTagMapper;
    private final CommentMapper commentMapper;
    private final TagMapper tagMapper;
    private final UserMapper userMapper;
    private final AdminAuditLogService auditLogService;

    public PageResponse<PostResponse> list(String keyword, String status, int page, int size) {
        int p = Math.max(1, page);
        int s = Math.min(Math.max(1, size), 100);

        LambdaQueryWrapper<Post> qw = new LambdaQueryWrapper<>();
        if (keyword != null && !keyword.trim().isEmpty()) {
            qw.like(Post::getTitle, keyword.trim());
        }
        // 默认只查 normal；all 表示不过滤
        if (status != null && !status.isEmpty() && !"all".equals(status)) {
            qw.eq(Post::getStatus, status);
        } else if (status == null || status.isEmpty()) {
            qw.eq(Post::getStatus, "normal");
        }
        qw.orderByDesc(Post::getCreatedAt);

        Page<Post> pager = new Page<>(p, s);
        Page<Post> result = postMapper.selectPage(pager, qw);

        List<Post> posts = result.getRecords();
        if (posts.isEmpty()) {
            return PageResponse.of(List.of(), 0, p, s);
        }

        Set<Long> userIds = posts.stream().map(Post::getUserId).collect(Collectors.toSet());
        Map<Long, User> userMap = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        List<PostResponse> items = posts.stream()
                .map(post -> PostConverter.toResponse(post, userMap.get(post.getUserId()), List.of()))
                .toList();

        return PageResponse.of(items, result.getTotal(), p, s);
    }

    /** 隐藏 / 恢复（软操作，status 字段） */
    @Transactional
    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking", CacheNames.STATS_OVERVIEW }, allEntries = true)
    public void updateStatus(Long postId, String newStatus) {
        if (!Arrays.asList("normal", "hidden").contains(newStatus)) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "状态只能是 normal / hidden");
        }
        Post post = postMapper.selectById(postId);
        if (post == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "作品不存在");
        }
        post.setStatus(newStatus);
        postMapper.updateById(post);
        log.info("管理员将作品 {} 状态改为 {}", postId, newStatus);

        boolean isHide = "hidden".equals(newStatus);
        auditLogService.record(
                "POST",
                isHide ? "POST_HIDE" : "POST_RESTORE",
                "POST",
                postId,
                "作品《" + post.getTitle() + "》",
                isHide ? "将作品状态设为隐藏（下架）" : "将作品状态恢复为正常公开"
        );
    }

    /**
     * 真删除：物理删除帖子 + 关联 + 标签统计 -1。
     */
    @Transactional
    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking", CacheNames.STATS_OVERVIEW }, allEntries = true)
    public void delete(Long postId) {
        Post post = postMapper.selectById(postId);
        if (post == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "作品不存在");
        }
        String postTitle = post.getTitle();

        // 标签 usage_count -1
        List<PostTag> postTags = postTagMapper.selectList(
                new LambdaQueryWrapper<PostTag>().eq(PostTag::getPostId, postId));
        for (PostTag pt : postTags) {
            Tag tag = tagMapper.selectById(pt.getTagId());
            if (tag != null) {
                tag.setUsageCount(Math.max(0, tag.getUsageCount() - 1));
                tagMapper.updateById(tag);
            }
        }

        // 删关联
        // 2026-10-13 软删除评论（改 status），保留方便后续审计
        com.svgplatform.modules.community.entity.Comment commentUpdate = new com.svgplatform.modules.community.entity.Comment();
        commentUpdate.setStatus("deleted");
        commentMapper.update(commentUpdate,
                new com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper<com.svgplatform.modules.community.entity.Comment>()
                        .eq(com.svgplatform.modules.community.entity.Comment::getPostId, postId));
        postTagMapper.delete(new LambdaQueryWrapper<PostTag>().eq(PostTag::getPostId, postId));
        postFileMapper.delete(new LambdaQueryWrapper<PostFile>().eq(PostFile::getPostId, postId));

        // 删作品
        postMapper.deleteById(postId);
        log.info("管理员真删除作品 {}", postId);

        auditLogService.record(
                "POST",
                "POST_DELETE",
                "POST",
                postId,
                "作品《" + postTitle + "》",
                "物理删除作品及其文件/标签关联，同步回收标签使用计数"
        );
    }
}