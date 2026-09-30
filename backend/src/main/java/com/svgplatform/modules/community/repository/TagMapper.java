package com.svgplatform.modules.community.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.community.entity.Tag;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * 标签数据访问层。
 */
@Mapper
public interface TagMapper extends BaseMapper<Tag> {

    /**
     * 列出全部标签，usage_count 实时计算（不依赖冗余字段）。
     * <p>
     * 冗余字段 tags.usage_count 容易和实际 post_tags 关联数不一致，
     * 这里改用子查询实时统计，保证前端显示的数字准确。
     */
    @Select("""
        SELECT
            t.id,
            t.name,
            t.slug,
            t.created_at,
            (SELECT COUNT(*)
             FROM post_tags pt
             JOIN posts p ON p.id = pt.post_id
             WHERE pt.tag_id = t.id AND p.status = 'normal') AS usage_count
        FROM tags t
        ORDER BY usage_count DESC, t.id ASC
        """)
    List<Tag> listAllWithRealCount();
}