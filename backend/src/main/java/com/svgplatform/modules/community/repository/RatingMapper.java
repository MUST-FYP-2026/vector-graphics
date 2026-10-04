package com.svgplatform.modules.community.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.community.entity.Rating;
import org.apache.ibatis.annotations.Mapper;

/**
 * 作品评分数据访问层。
 */
@Mapper
public interface RatingMapper extends BaseMapper<Rating> {
}