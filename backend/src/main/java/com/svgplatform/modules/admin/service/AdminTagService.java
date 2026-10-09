package com.svgplatform.modules.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.constant.ErrorCode;
import com.svgplatform.common.exception.BusinessException;
import com.svgplatform.modules.community.entity.PostTag;
import com.svgplatform.modules.community.entity.Tag;
import com.svgplatform.modules.community.repository.PostTagMapper;
import com.svgplatform.modules.community.repository.TagMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.cache.annotation.CacheEvict;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminTagService {

    private final TagMapper tagMapper;
    private final PostTagMapper postTagMapper;

    public List<Tag> listAll() {
        return tagMapper.selectList(
                new LambdaQueryWrapper<Tag>().orderByDesc(Tag::getUsageCount));
    }

    @Transactional
    @CacheEvict(value = "tags", allEntries = true)
    public Tag create(String name) {
        String trimmed = name.trim();
        if (trimmed.isEmpty() || trimmed.length() > 20) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "标签名 1-20 字符");
        }
        Long exists = tagMapper.selectCount(
                new LambdaQueryWrapper<Tag>().eq(Tag::getName, trimmed));
        if (exists != null && exists > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "标签已存在");
        }
        Tag tag = new Tag();
        tag.setName(trimmed);
        tag.setSlug("custom-" + Integer.toHexString(trimmed.hashCode()));
        tag.setUsageCount(0);
        tagMapper.insert(tag);
        return tag;
    }

    @Transactional
    @CacheEvict(value = "tags", allEntries = true)
    public void update(Long tagId, String name) {
        Tag tag = tagMapper.selectById(tagId);
        if (tag == null) throw new BusinessException(ErrorCode.NOT_FOUND, "标签不存在");
        String trimmed = name.trim();
        if (trimmed.isEmpty()) throw new BusinessException(ErrorCode.BAD_REQUEST, "标签名不能为空");
        tag.setName(trimmed);
        tagMapper.updateById(tag);
    }

    @Transactional
    @CacheEvict(value = "tags", allEntries = true)
    public void delete(Long tagId) {
        Tag tag = tagMapper.selectById(tagId);
        if (tag == null) throw new BusinessException(ErrorCode.NOT_FOUND, "标签不存在");
        // 删关联
        postTagMapper.delete(new LambdaQueryWrapper<PostTag>().eq(PostTag::getTagId, tagId));
        tagMapper.deleteById(tagId);
    }
}