import { request } from './client';
import type {
  User, PostItem, AdminComment, AdminReport, Announcement, PageResponse, PostTag,
  SensitiveWordItem, SensitiveCheckResult, AdminAuditLogItem, AdminAuditStats,
} from '@/types/api';

// ==================== 用户管理 ====================
export function adminListUsers(params: {
  keyword?: string; status?: string; role?: string; page?: number; size?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.keyword) qs.set('keyword', params.keyword);
  if (params.status) qs.set('status', params.status);
  if (params.role) qs.set('role', params.role);
  qs.set('page', String(params.page ?? 1));
  qs.set('size', String(params.size ?? 20));
  return request<PageResponse<User>>(`/api/admin/users?${qs.toString()}`);
}

export function adminDeleteUser(userId: number) {
  return request<null>(`/api/admin/users/${userId}`, { method: 'DELETE' });
}

export function adminUpdateUserStatus(userId: number, status: string) {
  return request<User>(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

// ==================== 作品管理 ====================
export function adminListPosts(params: {
  keyword?: string; status?: string; page?: number; size?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.keyword) qs.set('keyword', params.keyword);
  qs.set('status', params.status ?? 'normal');
  qs.set('page', String(params.page ?? 1));
  qs.set('size', String(params.size ?? 20));
  return request<PageResponse<PostItem>>(`/api/admin/posts?${qs.toString()}`);
}

export function adminUpdatePostStatus(postId: number, status: string) {
  return request<void>(`/api/admin/posts/${postId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminDeletePost(postId: number) {
  return request<void>(`/api/admin/posts/${postId}`, { method: 'DELETE' });
}

// ==================== 评论管理 ====================
export function adminListComments(params: {
  keyword?: string; status?: string; page?: number; size?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.keyword) qs.set('keyword', params.keyword);
  qs.set('status', params.status ?? 'normal');
  qs.set('page', String(params.page ?? 1));
  qs.set('size', String(params.size ?? 20));
  return request<PageResponse<AdminComment>>(`/api/admin/comments?${qs.toString()}`);
}

export function adminUpdateCommentStatus(commentId: number, status: string) {
  return request<void>(`/api/admin/comments/${commentId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function adminDeleteComment(commentId: number) {
  return request<void>(`/api/admin/comments/${commentId}`, { method: 'DELETE' });
}

// ==================== 公告 ====================
export function adminUpdateAnnouncement(data: Announcement) {
  return request<Announcement>('/api/admin/announcement', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
/** 上传公告背景图，返回 {url} */
export async function adminUploadAnnouncementImage(file: File): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const BASE = (() => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host === 'vector-graphics.de5.net') return 'https://api.vector-graphics.de5.net';
      if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:8080';
      return `http://${host}:8080`;
    }
    return process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';
  })();
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(`${BASE}/api/admin/announcement/image`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const json = await res.json();
  if (json.code !== 0) throw new Error(json.message || '上传失败');
  return json.data;
}
// ==================== 标签管理 ====================
export function adminListTags() {
  return request<PostTag[]>('/api/admin/tags');
}

export function adminCreateTag(name: string) {
  return request<PostTag>('/api/admin/tags', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function adminDeleteTag(tagId: number) {
  return request<void>(`/api/admin/tags/${tagId}`, { method: 'DELETE' });
}

/** 某作品的所有标签 */
export function adminListPostTags(postId: number) {
  return request<PostTag[]>(`/api/admin/posts/${postId}/tags`);
}

/** 给作品加标签 */
export function adminAddPostTag(postId: number, data: { tagId?: number; name?: string }) {
  return request<PostTag>(`/api/admin/posts/${postId}/tags`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** 移除作品的标签 */
export function adminRemovePostTag(postId: number, tagId: number) {
  return request<void>(`/api/admin/posts/${postId}/tags/${tagId}`, { method: 'DELETE' });
}

// ==================== 举报审核管理 ====================
export function adminListReports(params: {
  status?: string;
  targetType?: string;
  keyword?: string;
  page?: number;
  size?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.targetType) qs.set('targetType', params.targetType);
  if (params.keyword) qs.set('keyword', params.keyword);
  qs.set('page', String(params.page ?? 1));
  qs.set('size', String(params.size ?? 20));
  return request<PageResponse<AdminReport>>(`/api/admin/reports?${qs.toString()}`);
}

export function adminGetPendingReportCount() {
  return request<{ pendingCount: number }>('/api/admin/reports/pending-count');
}

export function adminHandleReport(
  reportId: number,
  data: { action: 'resolve_hide' | 'resolve_delete' | 'reject'; note?: string }
) {
  return request<void>(`/api/admin/reports/${reportId}/handle`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function adminDeleteReport(reportId: number) {
  return request<void>(`/api/admin/reports/${reportId}`, { method: 'DELETE' });
}

// ==================== 敏感词库管理 ====================
export function adminListSensitiveWords(params: {
  category?: string;
  keyword?: string;
  page?: number;
  size?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.category) qs.set('category', params.category);
  if (params.keyword) qs.set('keyword', params.keyword);
  qs.set('page', String(params.page ?? 1));
  qs.set('size', String(params.size ?? 20));
  return request<PageResponse<SensitiveWordItem>>(`/api/admin/sensitive-words?${qs.toString()}`);
}

export function adminAddSensitiveWords(data: {
  word: string;
  category?: string;
  strategy?: 'REJECT' | 'REPLACE';
  enabled?: number;
}) {
  return request<{ added: number }>('/api/admin/sensitive-words', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function adminUpdateSensitiveWord(
  id: number,
  data: {
    word?: string;
    category?: string;
    strategy?: 'REJECT' | 'REPLACE';
    enabled?: number;
  }
) {
  return request<SensitiveWordItem>(`/api/admin/sensitive-words/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function adminDeleteSensitiveWord(id: number) {
  return request<void>(`/api/admin/sensitive-words/${id}`, { method: 'DELETE' });
}

export function adminTestSensitiveWords(text: string) {
  return request<SensitiveCheckResult>('/api/admin/sensitive-words/test', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

// ==================== 操作审计日志 ====================
export function adminListAuditLogs(params: {
  module?: string;
  action?: string;
  keyword?: string;
  page?: number;
  size?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.module) qs.set('module', params.module);
  if (params.action) qs.set('action', params.action);
  if (params.keyword) qs.set('keyword', params.keyword);
  qs.set('page', String(params.page ?? 1));
  qs.set('size', String(params.size ?? 20));
  return request<PageResponse<AdminAuditLogItem>>(`/api/admin/audit-logs?${qs.toString()}`);
}

export function adminGetAuditStats() {
  return request<AdminAuditStats>('/api/admin/audit-logs/stats');
}