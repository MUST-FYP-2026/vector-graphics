package com.svgplatform.modules.stats.dto;

import lombok.Data;
import java.io.Serializable;
import java.util.List;
import java.util.Map;

@Data
public class StatsOverview implements Serializable {
    private Long totalUsers;
    private Long totalPosts;
    private Long totalConversions;
    private Long totalFiles;
    private Long totalComments;
    private Long totalRatings;
    private Long totalFavorites;
    private Long totalLikes;

    private Long todayUsers;
    private Long todayPosts;
    private Long todayConversions;
    private Long todayComments;

    private Long activeUsers7d;

    private List<DailyCount> last7Days;
    private List<DailyCount> last7DaysUsers;
    private List<DailyCount> last7DaysConversions;
    private List<DailyCount> last7DaysConvert;
    private List<DailyCount> last7DaysUpscale;
    private List<DailyCount> last7DaysCanvasPng;
    private List<DailyCount> lastMonthsCanvasPng;
    private List<DailyCount> lastMonthsConvert;
    private List<DailyCount> lastMonthsUpscale;

    private Map<String, Long> postSourceDist;
    private List<TopUser> topCreators;

    @Data
    public static class TopUser implements Serializable {
        private Long id;
        private String username;
        private String avatarUrl;
        private Long postCount;
    }
}