package com.svgplatform.modules.community.controller;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.community.converter.PostConverter;
import com.svgplatform.modules.community.dto.TagResponse;
import com.svgplatform.modules.community.entity.Tag;
import com.svgplatform.modules.community.repository.TagMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.cache.annotation.Cacheable;

import java.util.ArrayList;
import java.util.List;

/**
 * 标签接口。全部公开，未登录可访问。
 */
@RestController
@RequestMapping("/api/community/tags")
@RequiredArgsConstructor
public class TagController {

    private final TagMapper tagMapper;

    /**
     * 列出全部标签，按引用次数降序。
     */
    @GetMapping
    @Cacheable(value = "tags", key = "'all'")
    public ApiResponse<List<TagResponse>> listAll() {
        // 实时 JOIN 统计，不依赖 tags.usage_count 冗余字段
        List<Tag> tags = tagMapper.listAllWithRealCount();
        return ApiResponse.success(new ArrayList<>(tags.stream().map(PostConverter::toTagResponse).toList()));
    }
}