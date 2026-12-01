package com.svgplatform.modules.admin.controller;

import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.admin.service.AdminAuditLogService;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.PostTag;
import com.svgplatform.modules.community.entity.Tag;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.PostTagMapper;
import com.svgplatform.modules.community.repository.TagMapper;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;

/**
 * 管理员 - 作品标签管理。
 */
@RestController
@RequestMapping("/api/admin/posts/{postId}/tags")
@RequiredArgsConstructor
public class AdminPostTagController {

    private final PostMapper postMapper;
    private final TagMapper tagMapper;
    private final PostTagMapper postTagMapper;
    private final AdminAuditLogService auditLogService;

    /** 查作品的所有标签 */
    @GetMapping
    public ApiResponse<List<Tag>> list(@PathVariable("postId") Long postId) {
        List<PostTag> rels = postTagMapper.selectList(
                new LambdaQueryWrapper<PostTag>().eq(PostTag::getPostId, postId));
        if (rels.isEmpty()) return ApiResponse.success(List.of());
        List<Long> tagIds = rels.stream().map(PostTag::getTagId).toList();
        return ApiResponse.success(tagMapper.selectBatchIds(tagIds));
    }

    /** 加标签（可传已有 tagId 或新标签名 name） */
    @PostMapping
    @Transactional
    @CacheEvict(value = "tags", allEntries = true)
    public ApiResponse<Tag> add(@PathVariable("postId") Long postId, @RequestBody AddTagReq req) {
        Post post = postMapper.selectById(postId);
        if (post == null) throw new BusinessException(ErrorCode.NOT_FOUND, "作品不存在");

        Tag tag;
        if (req.getTagId() != null) {
            tag = tagMapper.selectById(req.getTagId());
            if (tag == null) throw new BusinessException(ErrorCode.NOT_FOUND, "标签不存在");
        } else if (req.getName() != null && !req.getName().trim().isEmpty()) {
            String name = req.getName().trim();
            tag = tagMapper.selectOne(new LambdaQueryWrapper<Tag>().eq(Tag::getName, name).last("LIMIT 1"));
            if (tag == null) {
                tag = new Tag();
                tag.setName(name);
                tag.setSlug("custom-" + Integer.toHexString(name.hashCode()));
                tag.setUsageCount(0);
                tagMapper.insert(tag);
            }
        } else {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "tagId 或 name 至少给一个");
        }

        // 检查是否已关联
        Long exists = postTagMapper.selectCount(
                new LambdaQueryWrapper<PostTag>()
                        .eq(PostTag::getPostId, postId)
                        .eq(PostTag::getTagId, tag.getId()));
        if (exists != null && exists > 0) {
            return ApiResponse.success(tag);
        }

        PostTag pt = new PostTag();
        pt.setPostId(postId);
        pt.setTagId(tag.getId());
        postTagMapper.insert(pt);

        tag.setUsageCount(tag.getUsageCount() + 1);
        tagMapper.updateById(tag);

        auditLogService.record(
                "TAG",
                "POST_TAG_ADD",
                "POST",
                postId,
                "作品《" + post.getTitle() + "》",
                "为作品添加标签「#" + tag.getName() + "」"
        );

        return ApiResponse.success(tag);
    }

    /** 移除作品的某标签（不删标签本身） */
    @DeleteMapping("/{tagId}")
    @Transactional
    @CacheEvict(value = "tags", allEntries = true)
    public ApiResponse<Void> remove(@PathVariable("postId") Long postId, @PathVariable("tagId") Long tagId) {
        Post post = postMapper.selectById(postId);
        int deleted = postTagMapper.delete(
                new LambdaQueryWrapper<PostTag>()
                        .eq(PostTag::getPostId, postId)
                        .eq(PostTag::getTagId, tagId));
        if (deleted > 0) {
            Tag tag = tagMapper.selectById(tagId);
            if (tag != null) {
                tag.setUsageCount(Math.max(0, tag.getUsageCount() - 1));
                tagMapper.updateById(tag);
                auditLogService.record(
                        "TAG",
                        "POST_TAG_REMOVE",
                        "POST",
                        postId,
                        post != null ? "作品《" + post.getTitle() + "》" : "作品 #" + postId,
                        "移除作品标签「#" + tag.getName() + "」"
                );
            }
        }
        return ApiResponse.success();
    }

    @Data
    public static class AddTagReq {
        private Long tagId;
        private String name;
    }
}