package com.svgplatform.modules.community.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.community.entity.UserFollow;
import org.apache.ibatis.annotations.Mapper;

/**
 * 用户关注关系 Mapper。
 */
@Mapper
public interface UserFollowMapper extends BaseMapper<UserFollow> {
}
