package com.svgplatform.modules.notification.controller;

import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.notification.dto.NotificationResponse;
import com.svgplatform.modules.notification.service.NotificationService;
import com.svgplatform.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 站内通知接口。
 */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    /**
     * 获取当前用户的通知列表（支持按类型筛选）
     */
    @GetMapping
    public ApiResponse<PageResponse<NotificationResponse>> list(
            @RequestParam(value = "type", required = false) String type,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "20") int size) {
        Long userId = SecurityUtils.currentUserId();
        return ApiResponse.success(notificationService.getNotifications(userId, type, page, size));
    }

    /**
     * 获取当前用户的未读通知数
     */
    @GetMapping("/unread-count")
    public ApiResponse<Map<String, Long>> unreadCount() {
        Long userId = SecurityUtils.currentUserId();
        long count = notificationService.getUnreadCount(userId);
        return ApiResponse.success(Map.of("unreadCount", count));
    }

    /**
     * 标记单条通知已读
     */
    @PatchMapping("/{id}/read")
    public ApiResponse<Void> markAsRead(@PathVariable("id") Long id) {
        Long userId = SecurityUtils.currentUserId();
        notificationService.markAsRead(userId, id);
        return ApiResponse.success();
    }

    /**
     * 一键标记所有通知已读
     */
    @PostMapping("/read-all")
    public ApiResponse<Void> markAllAsRead() {
        Long userId = SecurityUtils.currentUserId();
        notificationService.markAllAsRead(userId);
        return ApiResponse.success();
    }

    /**
     * 删除单条通知
     */
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable("id") Long id) {
        Long userId = SecurityUtils.currentUserId();
        notificationService.deleteNotification(userId, id);
        return ApiResponse.success();
    }

    /**
     * 清空所有已读通知
     */
    @DeleteMapping("/read")
    public ApiResponse<Void> clearRead() {
        Long userId = SecurityUtils.currentUserId();
        notificationService.clearReadNotifications(userId);
        return ApiResponse.success();
    }
}
