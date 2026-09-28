package com.svgplatform.modules.stats.dto;

import lombok.Data;
import java.io.Serializable;
import java.util.List;

@Data
public class StatsOverview implements Serializable {
    private Long totalUsers;
    private Long totalPosts;
    private Long totalConversions;
    private Long totalFiles;
    private Long todayUsers;
    private Long todayPosts;
    /** 近 7 天每天的作品数 [{date:"09-28", count:5}, ...] */
    private List<DailyCount> last7Days;
}