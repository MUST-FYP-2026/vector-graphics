package com.svgplatform.modules.admin.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.admin.entity.SensitiveWord;
import org.apache.ibatis.annotations.Mapper;

/**
 * 敏感词库 Mapper。
 */
@Mapper
public interface SensitiveWordMapper extends BaseMapper<SensitiveWord> {
}
