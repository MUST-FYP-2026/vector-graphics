package com.svgplatform.modules.notification.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.notification.dto.NotificationResponse;
import com.svgplatform.modules.notification.entity.Notification;
import com.svgplatform.modules.notification.repository.NotificationMapper;
import com.svgplatform.modules.notification.service.NotificationService;
import com.svgplatform.modules.user.entity.User;
import com.svgplatform.modules.user.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 站内通知业务实现。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationServiceImpl implements NotificationService {

    private final NotificationMapper notificationMapper;
    private final UserMapper userMapper;

    @Override
    public void sendNotification(Long targetUserId, Long actorId, String type, String title, String content, String targetType, Long targetId) {
        if (targetUserId == null) return;
        // 自己触发的操作不给自己发通知
        if (actorId != null && actorId.equals(targetUserId)) return;

        try {
            Notification n = new Notification();
            n.setUserId(targetUserId);
            n.setActorId(actorId);
            n.setType(type);
            n.setTitle(title != null ? title.trim() : "");
            n.setContent(content != null ? (content.length() > 500 ? content.substring(0, 500) : content.trim()) : "");
            n.setTargetType(targetType);
            n.setTargetId(targetId);
            n.setIsRead(0);
            n.setCreatedAt(LocalDateTime.now());
            notificationMapper.insert(n);
        } catch (Exception e) {
            log.warn("创建站内通知失败 [targetUserId={}, type={}]: {}", targetUserId, type, e.getMessage());
        }
    }

    @Override
    public PageResponse<NotificationResponse> getNotifications(Long userId, int page, int size) {
        return getNotifications(userId, null, page, size);
    }

    @Override
    public PageResponse<NotificationResponse> getNotifications(Long userId, String type, int page, int size) {
        Page<Notification> p = new Page<>(page, size);
        LambdaQueryWrapper<Notification> qw = new LambdaQueryWrapper<Notification>()
                .eq(Notification::getUserId, userId);
        if (type != null && !type.trim().isEmpty() && !"ALL".equalsIgnoreCase(type.trim())) {
            qw.eq(Notification::getType, type.trim().toUpperCase());
        }
        qw.orderByDesc(Notification::getCreatedAt);

        notificationMapper.selectPage(p, qw);

        List<Notification> records = p.getRecords();
        if (records.isEmpty()) {
            return PageResponse.of(Collections.emptyList(), p.getTotal(), page, size);
        }

        // 收集 actorId 批量查用户，避免 N+1
        Set<Long> actorIds = records.stream()
                .map(Notification::getActorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, User> userMap = Collections.emptyMap();
        if (!actorIds.isEmpty()) {
            List<User> users = userMapper.selectBatchIds(actorIds);
            userMap = users.stream().collect(Collectors.toMap(User::getId, u -> u));
        }

        Map<Long, User> finalUserMap = userMap;
        List<NotificationResponse> dtoList = records.stream().map(n -> {
            NotificationResponse res = new NotificationResponse();
            res.setId(n.getId());
            res.setType(n.getType());
            res.setTitle(n.getTitle());
            res.setContent(n.getContent());
            res.setTargetType(n.getTargetType());
            res.setTargetId(n.getTargetId());
            res.setIsRead(n.getIsRead());
            res.setCreatedAt(n.getCreatedAt());

            if (n.getActorId() != null && finalUserMap.containsKey(n.getActorId())) {
                User u = finalUserMap.get(n.getActorId());
                NotificationResponse.ActorInfo actor = new NotificationResponse.ActorInfo();
                actor.setId(u.getId());
                actor.setUsername(u.getUsername());
                actor.setAvatarUrl(u.getAvatarUrl());
                res.setActor(actor);
            }
            return res;
        }).collect(Collectors.toList());

        return PageResponse.of(dtoList, p.getTotal(), page, size);
    }

    @Override
    public long getUnreadCount(Long userId) {
        Long count = notificationMapper.selectCount(
                new LambdaQueryWrapper<Notification>()
                        .eq(Notification::getUserId, userId)
                        .eq(Notification::getIsRead, 0));
        return count != null ? count : 0L;
    }

    @Override
    @Transactional
    public void markAsRead(Long userId, Long notificationId) {
        notificationMapper.update(null,
                new LambdaUpdateWrapper<Notification>()
                        .eq(Notification::getId, notificationId)
                        .eq(Notification::getUserId, userId)
                        .set(Notification::getIsRead, 1));
    }

    @Override
    @Transactional
    public void markAllAsRead(Long userId) {
        notificationMapper.update(null,
                new LambdaUpdateWrapper<Notification>()
                        .eq(Notification::getUserId, userId)
                        .eq(Notification::getIsRead, 0)
                        .set(Notification::getIsRead, 1));
    }

    @Override
    @Transactional
    public void deleteNotification(Long userId, Long notificationId) {
        notificationMapper.delete(new LambdaQueryWrapper<Notification>()
                .eq(Notification::getId, notificationId)
                .eq(Notification::getUserId, userId));
    }

    @Override
    @Transactional
    public void clearReadNotifications(Long userId) {
        notificationMapper.delete(new LambdaQueryWrapper<Notification>()
                .eq(Notification::getUserId, userId)
                .eq(Notification::getIsRead, 1));
    }
}
