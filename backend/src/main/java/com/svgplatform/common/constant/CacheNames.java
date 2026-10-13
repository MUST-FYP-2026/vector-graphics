package com.svgplatform.common.constant;

/**
 * 缓存名常量。
 * <p>
 * 命名规则：{@code vg:cache:<cacheName>::<key>}，其中前缀和分隔符由 RedisConfig 自动加上。
 */
public final class CacheNames {

    /** 标签列表（TTL 10 分钟，标签增删改时清） */
    public static final String TAGS = "tags";

    /** 热度排行（TTL 5 分钟，自动过期） */
    public static final String RANKING = "ranking";

    /** 用户资料（TTL 5 分钟，改资料/头像时清） */
    public static final String USER_PROFILE = "userProfile";

    public static final String POST_LIST = "postList";
    public static final String POST_DETAIL = "postDetail";
    public static final String SEARCH_RESULT = "searchResult";
    public static final String FAVORITE_FOLDER = "favoriteFolder";
    public static final String STATS_OVERVIEW = "statsOverview";

    private CacheNames() {
    }
}