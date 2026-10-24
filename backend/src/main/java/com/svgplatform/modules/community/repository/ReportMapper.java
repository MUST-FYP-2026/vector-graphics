package com.svgplatform.modules.community.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.community.entity.Report;
import org.apache.ibatis.annotations.Mapper;

/**
 * 举报记录数据访问层。
 */
@Mapper
public interface ReportMapper extends BaseMapper<Report> {
}
