package com.svgplatform.config;

import com.fasterxml.jackson.annotation.JsonTypeInfo;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.jsontype.BasicPolymorphicTypeValidator;
import com.fasterxml.jackson.databind.jsontype.PolymorphicTypeValidator;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.svgplatform.common.constant.CacheNames;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

/**
 * Redis 缓存配置。
 * <p>
 * 缓存策略：
 * <ul>
 *   <li>Key 前缀：{@code vg:cache:}</li>
 *   <li>Key 序列化：String</li>
 *   <li>Value 序列化：Jackson（带 JavaTimeModule，支持 LocalDateTime）</li>
 *   <li>默认 TTL：5 分钟；各缓存可单独覆盖</li>
 *   <li>不缓存 null（防穿透）</li>
 * </ul>
 */
@Configuration
public class RedisConfig {

    /** Key 全局前缀 */
    private static final String KEY_PREFIX = "vg:cache:";

    /**
     * 通用 RedisTemplate（业务代码可直接注入使用）。
     */
    @Bean
    public RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory factory) {
        RedisTemplate<String, Object> template = new RedisTemplate<>();
        template.setConnectionFactory(factory);

        StringRedisSerializer keySer = new StringRedisSerializer();
        GenericJackson2JsonRedisSerializer valueSer = buildJsonSerializer();

        template.setKeySerializer(keySer);
        template.setHashKeySerializer(keySer);
        template.setValueSerializer(valueSer);
        template.setHashValueSerializer(valueSer);
        template.afterPropertiesSet();
        return template;
    }

    /**
     * Spring Cache 抽象的 CacheManager（用于 @Cacheable 等注解）。
     */
    @Bean
    public RedisCacheManager cacheManager(RedisConnectionFactory factory) {
        RedisCacheConfiguration defaultConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(5))
                .disableCachingNullValues()
                .prefixCacheNameWith(KEY_PREFIX)
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(buildJsonSerializer()));

        // 各缓存单独 TTL
        Map<String, RedisCacheConfiguration> perCache = new HashMap<>();
        perCache.put(CacheNames.TAGS, defaultConfig.entryTtl(Duration.ofMinutes(10)));
        perCache.put(CacheNames.RANKING, defaultConfig.entryTtl(Duration.ofMinutes(5)));
        perCache.put(CacheNames.USER_PROFILE, defaultConfig.entryTtl(Duration.ofMinutes(5)));
        perCache.put(CacheNames.POST_LIST, defaultConfig.entryTtl(Duration.ofMinutes(3)));
        perCache.put(CacheNames.POST_DETAIL, defaultConfig.entryTtl(Duration.ofMinutes(5)));
        perCache.put(CacheNames.SEARCH_RESULT, defaultConfig.entryTtl(Duration.ofMinutes(5)));
        perCache.put(CacheNames.FAVORITE_FOLDER, defaultConfig.entryTtl(Duration.ofMinutes(10)));
        perCache.put(CacheNames.STATS_OVERVIEW, defaultConfig.entryTtl(Duration.ofMinutes(5)));

        return RedisCacheManager.builder(factory)
                .cacheDefaults(defaultConfig)
                .withInitialCacheConfigurations(perCache)
                .build();
    }

    /**
     * 构造 JSON 序列化器。
     * <p>
     * 关键点：
     * <ul>
     *   <li>注册 JavaTimeModule → 支持 LocalDateTime</li>
     *   <li>activateDefaultTyping → 写入 {@code @class} 字段，反序列化时能还原成具体类</li>
     * </ul>
     */
    private GenericJackson2JsonRedisSerializer buildJsonSerializer() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        // 2026-10-13 prod safety: allowlist-based type validator, blocks gadget RCE.
        // 2026-10-13 prod safety: allowlist-based validator
        // 宽松版白名单：只允许项目包和标准库，拦截典型 gadget 链（JdbcRowSetImpl 等）
        PolymorphicTypeValidator ptv = BasicPolymorphicTypeValidator.builder()
                .allowIfSubType("com.svgplatform.")
                .allowIfSubType("java.")
                .allowIfSubType("org.springframework.")
                .build();
        mapper.activateDefaultTyping(
                ptv,
                ObjectMapper.DefaultTyping.NON_FINAL,
                JsonTypeInfo.As.PROPERTY
        );
        return new GenericJackson2JsonRedisSerializer(mapper);
    }
}