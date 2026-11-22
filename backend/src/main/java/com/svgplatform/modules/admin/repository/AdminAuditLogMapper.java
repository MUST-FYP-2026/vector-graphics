package com.svgplatform.modules.admin.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.admin.entity.AdminAuditLog;
import org.apache.ibatis.annotations.Mapper;

/**
 * 管理员操作审计日志 Mapper。
 */
@Mapper
public interface AdminAuditLogMapper extends BaseMapper<AdminAuditLog> {
}
