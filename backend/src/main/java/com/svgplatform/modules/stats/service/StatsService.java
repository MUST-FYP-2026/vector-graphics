package com.svgplatform.modules.stats.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.svgplatform.modules.community.entity.Post;
import com.svgplatform.modules.community.repository.PostMapper;
import com.svgplatform.modules.conversion.entity.Conversion;
import com.svgplatform.modules.conversion.repository.ConversionMapper;
import com.svgplatform.modules.file.entity.FileEntity;
import com.svgplatform.modules.file.repository.FileMapper;
import com.svgplatform.modules.stats.dto.DailyCount;
import com.svgplatform.modules.stats.dto.StatsOverview;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class StatsService {

    private final UserMapper userMapper;
    private final PostMapper postMapper;
    private final ConversionMapper conversionMapper;
    private final FileMapper fileMapper;

    public StatsOverview overview() {
        StatsOverview r = new StatsOverview();
        r.setTotalUsers(userMapper.selectCount(null));
        r.setTotalPosts(postMapper.selectCount(
                new LambdaQueryWrapper<Post>().eq(Post::getStatus, "normal")));
        r.setTotalConversions(conversionMapper.selectCount(null));
        r.setTotalFiles(fileMapper.selectCount(
                new LambdaQueryWrapper<FileEntity>().eq(FileEntity::getStatus, "normal")));

        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        r.setTodayUsers(userMapper.selectCount(
                new LambdaQueryWrapper<User>().ge(User::getCreatedAt, todayStart)));
        r.setTodayPosts(postMapper.selectCount(
                new LambdaQueryWrapper<Post>()
                        .eq(Post::getStatus, "normal")
                        .ge(Post::getCreatedAt, todayStart)));

        // 近 7 天作品数
        List<DailyCount> days = new ArrayList<>();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MM-dd");
        for (int i = 6; i >= 0; i--) {
            LocalDate d = LocalDate.now().minusDays(i);
            LocalDateTime start = d.atStartOfDay();
            LocalDateTime end = d.plusDays(1).atStartOfDay();
            Long c = postMapper.selectCount(
                    new LambdaQueryWrapper<Post>()
                            .eq(Post::getStatus, "normal")
                            .ge(Post::getCreatedAt, start)
                            .lt(Post::getCreatedAt, end));
            days.add(new DailyCount(d.format(fmt), c));
        }
        r.setLast7Days(days);
        return r;
    }
}