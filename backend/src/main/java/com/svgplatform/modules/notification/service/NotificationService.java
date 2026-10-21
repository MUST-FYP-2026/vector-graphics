package com.svgplatform.modules.notification.service;

import com.svgplatform.common.response.PageResponse;
import com.svgplatform.modules.notification.dto.NotificationResponse;

public interface NotificationService {

    /**
     * 发送通知（安全调用，内部捕获异常，绝不打断核心业务流程）
     */
    void sendNotification(Long targetUserId, Long actorId, String type, String title, String content, String targetType, Long targetId);

    /**
     * 分页查询当前用户通知
     */
    PageResponse<NotificationResponse> getNotifications(Long userId, int page, int size);

    /**
     * 按类型分页查询当前用户通知
     */
    PageResponse<NotificationResponse> getNotifications(Long userId, String type, int page, int size);

    /**
     * 获取未读通知数
     */
    long getUnreadCount(Long userId);

    /**
     * 标记单条已读
     */
    void markAsRead(Long userId, Long notificationId);

    /**
     * 标记全部已读
     */
    void markAllAsRead(Long userId);

    /**
     * 删除单条通知
     */
    void deleteNotification(Long userId, Long notificationId);

    /**
     * 清空当前用户所有已读通知
     */
    void clearReadNotifications(Long userId);
}
