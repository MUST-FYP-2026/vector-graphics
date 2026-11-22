import { request } from './client';
import type { PageResponse } from '@/types/api';

export interface NotificationItem {
  id: number;
  type: 'LIKE' | 'FAVORITE' | 'COMMENT' | 'RATING' | 'FORK' | 'FOLLOW' | 'SYSTEM';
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

/** 获取通知列表（支持按类型筛选） */
export function getNotifications(page = 1, size = 20, type?: string) {
  const qs = new URLSearchParams({ page: String(page), size: String(size) });
  if (type && type !== 'ALL') {
    qs.set('type', type);
  }
  return request<PageResponse<NotificationItem>>(`/api/notifications?${qs.toString()}`);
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

/** 删除单条通知 */
export function deleteNotification(id: number) {
  return request<void>(`/api/notifications/${id}`, { method: 'DELETE' });
}

/** 清空所有已读通知 */
export function clearReadNotifications() {
  return request<void>('/api/notifications/read', { method: 'DELETE' });
}
