import { request } from './client';
import type { PageResponse } from '@/types/api';

export interface NotificationItem {
  id: number;
  type: 'LIKE' | 'FAVORITE' | 'COMMENT' | 'SYSTEM';
  title: string;
  content: string;
  targetType: string;
  targetId: number;
  isRead: number;
  createdAt: string;
  actor?: {
    id: number;
    username: string;
    avatarUrl?: string;
  };
}

/** 获取通知列表 */
export function getNotifications(page = 1, size = 20) {
  return request<PageResponse<NotificationItem>>(`/api/notifications?page=${page}&size=${size}`);
}

/** 获取未读数量 */
export function getUnreadNotificationCount() {
  return request<{ unreadCount: number }>('/api/notifications/unread-count');
}

/** 标记单条已读 */
export function markNotificationAsRead(id: number) {
  return request<void>(`/api/notifications/${id}/read`, { method: 'PATCH' });
}

/** 全部标为已读 */
export function markAllNotificationsAsRead() {
  return request<void>('/api/notifications/read-all', { method: 'POST' });
}
