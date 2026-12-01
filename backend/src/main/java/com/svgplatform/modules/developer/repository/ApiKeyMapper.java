package com.svgplatform.modules.developer.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.svgplatform.modules.developer.entity.ApiKey;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

import java.time.LocalDateTime;

@Mapper
public interface ApiKeyMapper extends BaseMapper<ApiKey> {

    @Update("UPDATE api_keys SET total_calls = total_calls + 1, last_used_at = #{lastUsedAt}, last_used_ip = #{clientIp} WHERE id = #{id}")
    int incrementCallCount(@Param("id") Long id, @Param("lastUsedAt") LocalDateTime lastUsedAt, @Param("clientIp") String clientIp);
}
