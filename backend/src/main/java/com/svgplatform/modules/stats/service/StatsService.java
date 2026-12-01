package com.svgplatform.modules.stats.service;

import com.svgplatform.common.constant.CacheNames;
import org.springframework.cache.annotation.Cacheable;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.modules.community.entity.Comment;
import com.svgplatform.modules.community.entity.Favorite;
import com.svgplatform.modules.community.entity.Like;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.entity.Rating;
import com.svgplatform.modules.community.repository.CommentMapper;
import com.svgplatform.modules.community.repository.FavoriteMapper;
import com.svgplatform.modules.community.repository.LikeMapper;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.community.repository.RatingMapper;
import com.svgplatform.modules.conversion.entity.Conversion;
import com.svgplatform.modules.conversion.repository.ConversionMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.stats.entity.LoginLog;
import com.svgplatform.modules.stats.repository.LoginLogMapper;
import com.svgplatform.modules.stats.dto.DailyCount;
import com.svgplatform.modules.stats.dto.StatsOverview;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StatsService {

    private final UserMapper userMapper;
    private final PostMapper postMapper;
    private final ConversionMapper conversionMapper;
    private final FileMapper fileMapper;
    private final CommentMapper commentMapper;
    private final RatingMapper ratingMapper;
    private final FavoriteMapper favoriteMapper;
    private final LikeMapper likeMapper;
    private final LoginLogMapper loginLogMapper;

    @Cacheable(value = CacheNames.STATS_OVERVIEW, key = "'all'")
    public StatsOverview overview() {
        StatsOverview r = new StatsOverview();
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();

        r.setTotalUsers(userMapper.selectCount(
                new LambdaQueryWrapper<User>().eq(User::getStatus, "active")));
        r.setTotalPosts(postMapper.selectCount(
                new LambdaQueryWrapper<Post>().eq(Post::getStatus, "normal")));
        r.setTotalConversions(conversionMapper.selectCount(null));
        r.setTotalFiles(fileMapper.selectCount(
                new LambdaQueryWrapper<FileEntity>().eq(FileEntity::getStatus, "normal")));
        r.setTotalComments(commentMapper.selectCount(
                new LambdaQueryWrapper<Comment>().eq(Comment::getStatus, "normal")));
        r.setTotalRatings(ratingMapper.selectCount(null));
        r.setTotalFavorites(favoriteMapper.selectCount(null));
        r.setTotalLikes(likeMapper.selectCount(null));

        r.setTodayUsers(userMapper.selectCount(
                new LambdaQueryWrapper<User>()
                        .eq(User::getStatus, "active")
                        .ge(User::getCreatedAt, todayStart)));
        r.setTodayPosts(postMapper.selectCount(
                new LambdaQueryWrapper<Post>()
                        .eq(Post::getStatus, "normal")
                        .ge(Post::getCreatedAt, todayStart)));
        r.setTodayConversions(conversionMapper.selectCount(
                new LambdaQueryWrapper<Conversion>().ge(Conversion::getCreatedAt, todayStart)));
        r.setTodayComments(commentMapper.selectCount(
                new LambdaQueryWrapper<Comment>()
                        .eq(Comment::getStatus, "normal")
                        .ge(Comment::getCreatedAt, todayStart)));

        LocalDateTime weekAgo = LocalDate.now().minusDays(7).atStartOfDay();
        List<Post> recentPosts = postMapper.selectList(
                new LambdaQueryWrapper<Post>()
                        .eq(Post::getStatus, "normal")
                        .ge(Post::getCreatedAt, weekAgo));
        r.setActiveUsers7d(recentPosts.stream().map(Post::getUserId).distinct().count());

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MM-dd");
        List<DailyCount> postsTrend = new ArrayList<>();
        List<DailyCount> usersTrend = new ArrayList<>();
        List<DailyCount> conversionsTrend = new ArrayList<>();
        List<DailyCount> convertTrend = new ArrayList<>();
        List<DailyCount> upscaleTrend = new ArrayList<>();
        List<DailyCount> canvasPngTrend = new ArrayList<>();

        for (int i = 6; i >= 0; i--) {
            LocalDate d = LocalDate.now().minusDays(i);
            LocalDateTime start = d.atStartOfDay();
            LocalDateTime end = d.plusDays(1).atStartOfDay();
            
            // 原有逻辑（用户、作品、总转换）
            postsTrend.add(new DailyCount(d.format(fmt), 
                    postMapper.selectCount(new LambdaQueryWrapper<Post>()
                            .eq(Post::getStatus, "normal").ge(Post::getCreatedAt, start).lt(Post::getCreatedAt, end))));
            usersTrend.add(new DailyCount(d.format(fmt),
                    loginLogMapper.selectCount(new LambdaQueryWrapper<LoginLog>()
                            .ge(LoginLog::getLoginAt, start).lt(LoginLog::getLoginAt, end))));
            conversionsTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>().ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            
            // 新增分类统计
            convertTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "SVG").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            upscaleTrend.add(new DailyCount(d.format(fmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            
            // 新增：SVG转PNG（从 files 表查 source = 'canvas'）
            canvasPngTrend.add(new DailyCount(d.format(fmt),
                    fileMapper.selectCount(new LambdaQueryWrapper<FileEntity>()
                            .eq(FileEntity::getSource, "canvas").ge(FileEntity::getCreatedAt, start).lt(FileEntity::getCreatedAt, end))));
        }
        r.setLast7Days(postsTrend);
        r.setLast7DaysUsers(usersTrend);
        r.setLast7DaysConversions(conversionsTrend);
        r.setLast7DaysConvert(convertTrend);
        r.setLast7DaysUpscale(upscaleTrend);
        r.setLast7DaysCanvasPng(canvasPngTrend);

        // 统计近 6 个月
        List<DailyCount> monthsConvertTrend = new ArrayList<>();
        List<DailyCount> monthsUpscaleTrend = new ArrayList<>();
        List<DailyCount> monthsCanvasPngTrend = new ArrayList<>();
        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = YearMonth.now().minusMonths(i);
            LocalDateTime start = ym.atDay(1).atStartOfDay();
            LocalDateTime end = ym.plusMonths(1).atDay(1).atStartOfDay();
            
            monthsConvertTrend.add(new DailyCount(ym.format(monthFmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "SVG").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            monthsUpscaleTrend.add(new DailyCount(ym.format(monthFmt),
                    conversionMapper.selectCount(new LambdaQueryWrapper<Conversion>()
                            .eq(Conversion::getTargetFormat, "UPSCALED").ge(Conversion::getCreatedAt, start).lt(Conversion::getCreatedAt, end))));
            
            monthsCanvasPngTrend.add(new DailyCount(ym.format(monthFmt),
                    fileMapper.selectCount(new LambdaQueryWrapper<FileEntity>()
                            .eq(FileEntity::getSource, "canvas").ge(FileEntity::getCreatedAt, start).lt(FileEntity::getCreatedAt, end))));
        }
        r.setLastMonthsConvert(monthsConvertTrend);
        r.setLastMonthsUpscale(monthsUpscaleTrend);
        r.setLastMonthsCanvasPng(monthsCanvasPngTrend);


        Map<String, Long> dist = new HashMap<>();
        dist.put("convert", fileMapper.selectCount(
                new LambdaQueryWrapper<FileEntity>().eq(FileEntity::getSource, "convert")));
        dist.put("upscale", fileMapper.selectCount(
                new LambdaQueryWrapper<FileEntity>().eq(FileEntity::getSource, "upscale")));
        r.setPostSourceDist(dist);

        List<Post> allPosts = postMapper.selectList(
                new LambdaQueryWrapper<Post>().eq(Post::getStatus, "normal"));
        Map<Long, Long> countByUser = allPosts.stream()
                .collect(Collectors.groupingBy(Post::getUserId, Collectors.counting()));
        List<Map.Entry<Long, Long>> top5 = countByUser.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .limit(5)
                .toList();

        List<StatsOverview.TopUser> topUsers = new ArrayList<>();
        for (Map.Entry<Long, Long> e : top5) {
            User u = userMapper.selectById(e.getKey());
            if (u != null) {
                StatsOverview.TopUser tu = new StatsOverview.TopUser();
                tu.setId(u.getId());
                tu.setUsername(u.getUsername());
                tu.setAvatarUrl(u.getAvatarUrl());
                tu.setPostCount(e.getValue());
                topUsers.add(tu);
            }
        }
        r.setTopCreators(topUsers);

        return r;
    }
}