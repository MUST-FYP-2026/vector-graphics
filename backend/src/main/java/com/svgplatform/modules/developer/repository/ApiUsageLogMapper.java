package com.svgplatform.modules.developer.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.developer.entity.ApiUsageLog;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface ApiUsageLogMapper extends BaseMapper<ApiUsageLog> {
}
