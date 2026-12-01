'use client';

import { Flame } from 'lucide-react';
import { Dices } from 'lucide-react';
import { Plus } from 'lucide-react';
import { Sparkles } from 'lucide-react';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { RequireAdmin } from '@/components/require-admin';
import { ImageCropper } from '@/components/image-cropper';
import { assetUrl } from '@/lib/api/client';
import {
  adminListUsers, adminUpdateUserStatus, adminDeleteUser,
  adminListPosts, adminUpdatePostStatus, adminDeletePost,
  adminListComments, adminUpdateCommentStatus, adminDeleteComment,
  adminUpdateAnnouncement,
  adminListTags, adminCreateTag, adminDeleteTag,
  adminUploadAnnouncementImage,
  adminListReports, adminGetPendingReportCount, adminHandleReport, adminDeleteReport,
  adminListSensitiveWords, adminAddSensitiveWords, adminUpdateSensitiveWord,
  adminDeleteSensitiveWord, adminTestSensitiveWords,
  adminListAuditLogs, adminGetAuditStats,
} from '@/lib/api/admin';
import { getAnnouncement } from '@/lib/api/community';
import type {
  User, PostItem, AdminComment, AdminReport, Announcement, PageResponse, PostTag,
  SensitiveWordItem, SensitiveCheckResult, AdminAuditLogItem, AdminAuditStats,
} from '@/types/api';
import {
  Loader2, Shield, Users, ImageIcon, MessageCircle, Megaphone,
  Search, ChevronLeft, ChevronRight, Ban, CheckCircle2, Eye, Hash, X,
  EyeOff, Trash2, Save, AlertCircle, Flag, XCircle, ShieldAlert,
  ClipboardList, Download, RefreshCw,
} from 'lucide-react';
import { toast } from '@/lib/toast-store';
import { confirm } from '@/lib/confirm-store';

type TabKey = 'users' | 'posts' | 'comments' | 'reports' | 'sensitive' | 'tags' | 'announcement' | 'audit';

export default function AdminPage() {
  return (
    <>
      <Header />
      <RequireAdmin>
        <AdminContent />
      </RequireAdmin>
    </>
  );
}

function AdminContent() {
  const [tab, setTab] = useState<TabKey>('users');
  const [pendingReports, setPendingReports] = useState(0);

  const refreshPendingReports = useCallback(() => {
    adminGetPendingReportCount()
      .then((res) => setPendingReports(res.pendingCount || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshPendingReports();
  }, [refreshPendingReports]);

  return (
    <main className="min-h-screen py-8 px-6 relative">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative max-w-7xl mx-auto">
        {/* 头部 */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
            <Shield className="w-8 h-8 text-[#f9cf00]" />
            管理后台
          </h1>
          <p className="text-sm text-[#f2f2f2]/50">
            管理用户、作品、评论、举报审核、敏感词库、标签、公告与安全操作审计日志
          </p>
        </div>

        {/* Tab 栏 */}
        <div className="glass-card mb-6 flex items-center border-b border-white/5 overflow-x-auto">
          {[
            { key: 'users' as TabKey,        label: '用户',     icon: Users },
            { key: 'posts' as TabKey,        label: '作品',     icon: ImageIcon },
            { key: 'comments' as TabKey,     label: '评论',     icon: MessageCircle },
            { key: 'reports' as TabKey,      label: '举报审核', icon: Flag, badge: pendingReports },
            { key: 'sensitive' as TabKey,    label: '敏感词库', icon: ShieldAlert },
            { key: 'tags' as TabKey,         label: '标签',     icon: Hash },
            { key: 'announcement' as TabKey, label: '公告',     icon: Megaphone },
            { key: 'audit' as TabKey,        label: '操作日志', icon: ClipboardList },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`relative flex-1 flex items-center justify-center gap-2 px-5 py-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  active ? 'text-[#f9cf00]' : 'text-white/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
                {t.badge != null && t.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none">
                    {t.badge > 99 ? '99+' : t.badge}
                  </span>
                )}
                {active && (
                  <span className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-[#f9cf00] rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* 内容 */}
        {tab === 'users' && <UsersTab />}
        {tab === 'posts' && <PostsTab />}
        {tab === 'comments' && <CommentsTab />}
        {tab === 'reports' && <ReportsTab onCountChange={refreshPendingReports} />}
        {tab === 'sensitive' && <SensitiveWordsTab />}
        {tab === 'tags' && <TagsTab />}
        {tab === 'announcement' && <AnnouncementTab />}
        {tab === 'audit' && <AuditLogsTab />}
      </div>
    </main>
  );
}

// ==================== 用户 Tab ====================

function UsersTab() {
  const [list, setList] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminListUsers({ keyword, status, role, page, size })
      .then((res: PageResponse<User>) => {
        setList(res.items);
        setTotal(res.total);
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载失败'))
      .finally(() => setLoading(false));
  }, [keyword, status, role, page, size]);

  useEffect(() => { load(); }, [load]);

  const handleStatus = async (userId: number, newStatus: string) => {
    const ok = await confirm({
      title: newStatus === 'disabled' ? '确认封禁用户' : '确认解封用户',
      message: newStatus === 'disabled' ? '封禁后该用户将无法登录。' : '解封后该用户可以正常使用。',
      danger: newStatus === 'disabled',
      confirmText: newStatus === 'disabled' ? '封禁' : '解封',
    });
    if (!ok) return;
    try {
      await adminUpdateUserStatus(userId, newStatus);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleDelete = async (userId: number, username: string) => {
    const ok = await confirm({
      title: '删除用户',
      message: `确认删除用户「${username}」？此操作不可恢复，用户的所有帖子、评论等数据将一并清理。`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await adminDeleteUser(userId);
      toast.success('已删除');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / size));

  return (
    <div>
      {/* 筛选栏 */}
      <div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 focus-within:border-[#f9cf00]/50 transition-colors">
          <Search className="w-4 h-4 text-white/40 shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { setKeyword(searchInput.trim()); setPage(1); } }}
            placeholder="搜索邮箱或用户名..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/30"
          />
          <button
            onClick={() => { setKeyword(searchInput.trim()); setPage(1); }}
            className="px-3 py-1 rounded bg-[#f9cf00] text-black text-xs font-medium hover:bg-[#e6bf00] transition-colors"
          >
            搜索
          </button>
        </div>

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        >
          <option value="" className="bg-[#15161a]">全部状态</option>
          <option value="active" className="bg-[#15161a]">正常</option>
          <option value="disabled" className="bg-[#15161a]">封禁</option>
        </select>

        <select
          value={role}
          onChange={(e) => { setRole(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        >
          <option value="" className="bg-[#15161a]">全部角色</option>
          <option value="user" className="bg-[#15161a]">普通用户</option>
          <option value="admin" className="bg-[#15161a]">管理员</option>
        </select>

        <span className="text-xs text-[#f2f2f2]/50">共 {total} 人</span>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-[#f2f2f2]/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载中...
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-sm table-fixed">
            <colgroup>
              <col className="w-16" />
              <col className="w-[200px]" />
              <col />
              <col className="w-24" />
              <col className="w-24" />
              <col className="w-[190px]" />
            </colgroup>
            <thead>
              <tr className="border-b border-white/10 text-[#f2f2f2]/50 text-xs">
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">用户</th>
                <th className="text-left px-4 py-3">邮箱</th>
                <th className="text-left px-4 py-3">角色</th>
                <th className="text-left px-4 py-3">状态</th>
                <th className="text-right px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="px-4 py-3 text-[#f2f2f2]/60">#{u.id}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-[10px] font-bold overflow-hidden shrink-0">
                        {u.avatarUrl ? (
                          <img src={assetUrl(u.avatarUrl)} alt="" className="w-full h-full object-cover" />
                        ) : (
                          u.username[0].toUpperCase()
                        )}
                      </div>
                      <Link href={`/profile/${u.username}`} className="hover:text-[#f9cf00] transition-colors truncate" title={u.username}>
                        {u.username}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#f2f2f2]/70">{u.email}</td>
                  <td className="px-4 py-3">
                    {u.role === 'admin' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/30 text-[#f9cf00] text-xs">
                        管理员
                      </span>
                    ) : (
                      <span className="text-[#f2f2f2]/60 text-xs">普通用户</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.status === 'active' ? (
                      <span className="flex items-center gap-1 text-green-400 text-xs">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 正常
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-400 text-xs">
                        <Ban className="w-3.5 h-3.5" /> 封禁
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                      {u.role === 'admin' ? (
                        <span className="text-xs text-white/30">—</span>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          {u.status === 'active' ? (
                            <button
                              onClick={() => handleStatus(u.id, 'disabled')}
                              className="px-3 py-1 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs hover:bg-orange-500/20 transition-colors"
                            >
                              封禁
                            </button>
                          ) : (
                            <button
                              onClick={() => handleStatus(u.id, 'active')}
                              className="px-3 py-1 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-xs hover:bg-green-500/20 transition-colors"
                            >
                              解封
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(u.id, u.username)}
                            className="px-3 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
                          >
                            删除
                          </button>
                        </div>
                      )}
                    </td>
                </tr>
              ))}
            </tbody>
          </table>

          {list.length === 0 && (
            <div className="py-16 text-center text-[#f2f2f2]/40 text-sm">没有匹配的用户</div>
          )}
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm text-[#f2f2f2]/60">
            第 {page} / {totalPages} 页
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// ==================== 作品 Tab ====================

function PostsTab() {
  const [list, setList] = useState<PostItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminListPosts({ keyword, status, page, size })
      .then((res) => {
        setList(res.items);
        setTotal(res.total);
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载失败'))
      .finally(() => setLoading(false));
  }, [keyword, status, page, size]);

  useEffect(() => { load(); }, [load]);

  const handleStatus = async (postId: number, newStatus: string) => {
    const labels: Record<string, string> = {
      hidden: '隐藏', normal: '恢复', deleted: '删除',
    };
    const ok = await confirm({
      title: `确认${labels[newStatus]}作品`,
      message: `确认${labels[newStatus]}这个作品？`,
      danger: newStatus === 'deleted',
      confirmText: labels[newStatus],
    });
    if (!ok) return;
    try {
      if (newStatus === 'deleted') {
        await adminDeletePost(postId);
      } else {
        await adminUpdatePostStatus(postId, newStatus);
      }
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / size));

  return (
    <div>
      <div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 focus-within:border-[#f9cf00]/50 transition-colors">
          <Search className="w-4 h-4 text-white/40 shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { setKeyword(searchInput.trim()); setPage(1); } }}
            placeholder="搜索标题..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/30"
          />
          <button
            onClick={() => { setKeyword(searchInput.trim()); setPage(1); }}
            className="px-3 py-1 rounded bg-[#f9cf00] text-black text-xs font-medium hover:bg-[#e6bf00]"
          >
            搜索
          </button>
        </div>

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        >
          <option value="" className="bg-[#15161a]">全部状态</option>
          <option value="normal" className="bg-[#15161a]">正常</option>
          <option value="hidden" className="bg-[#15161a]">隐藏</option>
          <option value="deleted" className="bg-[#15161a]">已删除</option>
        </select>

        <span className="text-xs text-[#f2f2f2]/50">共 {total} 件</span>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-[#f2f2f2]/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载中...
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[#f2f2f2]/50 text-xs">
                <th className="text-left px-4 py-3">ID</th>
                <th className="text-left px-4 py-3">作品</th>
                <th className="text-left px-4 py-3">作者</th>
                <th className="text-left px-4 py-3">数据</th>
                <th className="text-left px-4 py-3">状态</th>
                <th className="text-right px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="px-4 py-3 text-[#f2f2f2]/60">#{p.id}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 max-w-xs">
                      <div className="w-8 h-8 rounded bg-white/5 overflow-hidden shrink-0">
                        {p.coverUrl ? (
                          <img src={assetUrl(p.coverUrl)} alt="" className="w-full h-full object-cover" />
                        ) : null}
                      </div>
                      <Link
                        href={`/community/post/${p.id}`}
                        className="truncate hover:text-[#f9cf00] transition-colors"
                        title={p.title}
                      >
                        {p.title}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#f2f2f2]/70">{p.username || '未知'}</td>
                  <td className="px-4 py-3 text-xs text-[#f2f2f2]/50">
                    👁{p.viewCount} ♡{p.likeCount} 💬{p.commentCount}
                  </td>
                  <td className="px-4 py-3">
                    {p.status === 'normal' && <span className="text-green-400 text-xs">正常</span>}
                    {p.status === 'hidden' && <span className="text-yellow-400 text-xs">隐藏</span>}
                    {p.status === 'deleted' && <span className="text-red-400 text-xs">已删除</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {p.status === 'normal' ? (
                        <button
                          onClick={() => handleStatus(p.id, 'hidden')}
                          className="p-1.5 rounded hover:bg-yellow-500/20 text-yellow-400 transition-colors"
                          title="隐藏"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      ) : p.status === 'hidden' ? (
                        <button
                          onClick={() => handleStatus(p.id, 'normal')}
                          className="p-1.5 rounded hover:bg-green-500/20 text-green-400 transition-colors"
                          title="恢复"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                      {p.status !== 'deleted' && (
                        <button
                          onClick={() => handleStatus(p.id, 'deleted')}
                          className="p-1.5 rounded hover:bg-red-500/20 text-red-400 transition-colors"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {list.length === 0 && (
            <div className="py-16 text-center text-[#f2f2f2]/40 text-sm">没有匹配的作品</div>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm text-[#f2f2f2]/60">第 {page} / {totalPages} 页</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// ==================== 评论 Tab ====================

function CommentsTab() {
  const [list, setList] = useState<AdminComment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminListComments({ keyword, status, page, size })
      .then((res) => {
        setList(res.items);
        setTotal(res.total);
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载失败'))
      .finally(() => setLoading(false));
  }, [keyword, status, page, size]);

  useEffect(() => { load(); }, [load]);

  const handleStatus = async (commentId: number, newStatus: string) => {
    const labels: Record<string, string> = {
      hidden: '隐藏', normal: '恢复', deleted: '删除',
    };
    const ok = await confirm({
      title: `确认${labels[newStatus]}评论`,
      message: `确认${labels[newStatus]}这条评论？`,
      danger: newStatus === 'deleted',
      confirmText: labels[newStatus],
    });
    if (!ok) return;
    try {
      if (newStatus === 'deleted') {
        await adminDeleteComment(commentId);
      } else {
        await adminUpdateCommentStatus(commentId, newStatus);
      }
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / size));

  return (
    <div>
      <div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 focus-within:border-[#f9cf00]/50 transition-colors">
          <Search className="w-4 h-4 text-white/40 shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { setKeyword(searchInput.trim()); setPage(1); } }}
            placeholder="搜索评论内容..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/30"
          />
          <button
            onClick={() => { setKeyword(searchInput.trim()); setPage(1); }}
            className="px-3 py-1 rounded bg-[#f9cf00] text-black text-xs font-medium hover:bg-[#e6bf00]"
          >
            搜索
          </button>
        </div>

        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        >
          <option value="" className="bg-[#15161a]">全部状态</option>
          <option value="normal" className="bg-[#15161a]">正常</option>
          <option value="hidden" className="bg-[#15161a]">隐藏</option>
          <option value="deleted" className="bg-[#15161a]">已删除</option>
        </select>

        <span className="text-xs text-[#f2f2f2]/50">共 {total} 条</span>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-[#f2f2f2]/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载中...
        </div>
      ) : (
        <div className="space-y-3">
          {list.length === 0 ? (
            <div className="glass-card py-16 text-center text-[#f2f2f2]/40 text-sm">没有匹配的评论</div>
          ) : (
            list.map((c) => (
              <div key={c.id} className="glass-card p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-[10px] font-bold overflow-hidden shrink-0">
                        {c.userAvatar ? (
                          <img src={assetUrl(c.userAvatar)} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (c.username?.[0] || '?').toUpperCase()
                        )}
                      </div>
                      <span className="text-sm font-medium">{c.username || '匿名'}</span>
                      <span className="text-xs text-[#f2f2f2]/40">评论于</span>
                      <Link
                        href={`/community/post/${c.postId}`}
                        className="text-xs text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors truncate max-w-xs"
                      >
                        《{c.postTitle || '已删除作品'}》
                      </Link>
                      <span className="text-xs text-[#f2f2f2]/40">
                        {new Date(c.createdAt).toLocaleString('zh-CN')}
                      </span>
                      {c.status !== 'normal' && (
                        <span className={`px-2 py-0.5 rounded text-[10px] ${
                          c.status === 'hidden' ? 'bg-yellow-500/15 text-yellow-400' : 'bg-red-500/15 text-red-400'
                        }`}>
                          {c.status === 'hidden' ? '已隐藏' : '已删除'}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#f2f2f2]/80 whitespace-pre-wrap break-words">
                      {c.content}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {c.status === 'normal' ? (
                      <button
                        onClick={() => handleStatus(c.id, 'hidden')}
                        className="p-1.5 rounded hover:bg-yellow-500/20 text-yellow-400 transition-colors"
                        title="隐藏"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                      </button>
                    ) : c.status === 'hidden' ? (
                      <button
                        onClick={() => handleStatus(c.id, 'normal')}
                        className="p-1.5 rounded hover:bg-green-500/20 text-green-400 transition-colors"
                        title="恢复"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                    {c.status !== 'deleted' && (
                      <button
                        onClick={() => handleStatus(c.id, 'deleted')}
                        className="p-1.5 rounded hover:bg-red-500/20 text-red-400 transition-colors"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm text-[#f2f2f2]/60">第 {page} / {totalPages} 页</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// ==================== 公告 Tab ====================

function AnnouncementTab() {
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [heroCropSrc, setHeroCropSrc] = useState<string | null>(null);

  const [data, setData] = useState<Announcement>({
    title: '',
    content: '',
    bgColor: '#1a1c20',
    textColor: '#ffffff',
    bgImageUrl: null,
    bgOpacity: 0.3,
    heroBgColor: '#1a1c20',
    heroBgImageUrl: null,
    heroBgOpacity: 0.3,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState('');

  useEffect(() => {
    getAnnouncement()
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(''), 2000);
    return () => clearTimeout(t);
  }, [banner]);

  const handleSave = async () => {
    if (!data.title.trim()) {
      toast.error('标题不能为空');
      return;
    }
    setSaving(true);
    try {
      await adminUpdateAnnouncement(data);
      setBanner('✅ 公告已更新');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-20 text-[#f2f2f2]/50">
        <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载中...
      </div>
    );
  }

  return (
    <div>
      <div className="glass-card p-6 mb-6">
        <h3 className="text-base font-medium mb-4">编辑公告</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-[#f2f2f2]/60 mb-2">标题</label>
            <input
              type="text"
              value={data.title}
              onChange={(e) => setData({ ...data, title: e.target.value.slice(0, 100) })}
              placeholder="例如：平台公告与更新日志"
              className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs text-[#f2f2f2]/60 mb-2">内容</label>
            <textarea
              value={data.content}
              onChange={(e) => setData({ ...data, content: e.target.value.slice(0, 1000) })}
              placeholder="公告内容..."
              rows={4}
              className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">背景色</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={data.bgColor}
                  onChange={(e) => setData({ ...data, bgColor: e.target.value })}
                  className="w-10 h-10 rounded cursor-pointer border border-white/10"
                />
                <input
                  type="text"
                  value={data.bgColor}
                  onChange={(e) => setData({ ...data, bgColor: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">文字色</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={data.textColor}
                  onChange={(e) => setData({ ...data, textColor: e.target.value })}
                  className="w-10 h-10 rounded cursor-pointer border border-white/10"
                />
                <input
                  type="text"
                  value={data.textColor}
                  onChange={(e) => setData({ ...data, textColor: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors font-mono"
                />
              </div>
            </div>
          </div>
            <div className="pt-4 border-t border-white/10 mt-4">
              <h4 className="text-sm font-medium text-[#f9cf00] mb-3">左侧欢迎卡片设置</h4>
            </div>
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">欢迎卡背景色</label>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded border border-white/20" style={{ backgroundColor: data.heroBgColor || '#1a1c20' }} />
                <input
                  type="text"
                  value={data.heroBgColor || ''}
                  onChange={(e) => setData({ ...data, heroBgColor: e.target.value })}
                  placeholder="#1a1c20"
                  className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">欢迎卡背景图</label>
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#f9cf00]/50 cursor-pointer transition-colors text-sm text-white/80">
                  <ImageIcon className="w-4 h-4" />
                  {data.heroBgImageUrl ? '更换背景图' : '选择背景图'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => setHeroCropSrc(reader.result as string);
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                {data.heroBgImageUrl && (
                  <button onClick={() => setData({ ...data, heroBgImageUrl: null })}
                    className="px-3 py-1.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                    移除
                  </button>
                )}
              </div>
            </div>
            
          {data.heroBgImageUrl && (
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">
                欢迎卡图片透明度（{(data.heroBgOpacity ?? 0.3).toFixed(2)}）
              </label>
              <div className="relative flex items-center w-full h-4">
                <input
                  type="range"
                  min={0.05} max={1} step={0.05}
                  value={data.heroBgOpacity ?? 0.3}
                  onChange={(e) => setData({ ...data, heroBgOpacity: Number(e.target.value) })}
                  className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer outline-none
                             [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:bg-transparent
                             [&::-webkit-slider-thumb]:appearance-none 
                             [&::-webkit-slider-thumb]:w-4 
                             [&::-webkit-slider-thumb]:h-4 
                             [&::-webkit-slider-thumb]:rounded-full 
                             [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                             [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.8)]
                             [&::-webkit-slider-thumb]:-mt-1.5
                             [&::-webkit-slider-thumb]:transition-transform
                             hover:[&::-webkit-slider-thumb]:scale-125"
                />
              </div>
            </div>
          )}

          {/* 下面原本是右侧公告卡设置 */}
            <div className="pt-4 border-t border-white/10 mt-4">
              <h4 className="text-sm font-medium text-[#f9cf00] mb-3">右侧公告卡片设置</h4>
            </div>
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">背景图</label>
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#f9cf00]/50 cursor-pointer transition-colors text-sm text-white/80">
                  <ImageIcon className="w-4 h-4" />
                  {data.bgImageUrl ? '更换背景图' : '选择背景图'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => setCropSrc(reader.result as string);
                      reader.readAsDataURL(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {data.bgImageUrl && (
                  <button onClick={() => setData({ ...data, bgImageUrl: null })} className="px-3 py-1.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                    移除
                  </button>
                )}
              </div>
            </div>

          {data.bgImageUrl && (
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">
                图片透明度（{(data.bgOpacity ?? 0.3).toFixed(2)}）
              </label>
              <div className="relative flex items-center w-full h-4">
                <input
                  type="range"
                  min={0.05} max={1} step={0.05}
                  value={data.bgOpacity ?? 0.3}
                  onChange={(e) => setData({ ...data, bgOpacity: Number(e.target.value) })}
                  className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer outline-none
                             [&::-webkit-slider-thumb]:appearance-none 
                             [&::-webkit-slider-thumb]:w-3.5 
                             [&::-webkit-slider-thumb]:h-3.5 
                             [&::-webkit-slider-thumb]:rounded-full 
                             [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                             [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.8)]
                             [&::-webkit-slider-thumb]:transition-transform
                             hover:[&::-webkit-slider-thumb]:scale-125"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 预览 */}
      <div className="glass-card p-6 mb-6">
        <h3 className="text-base font-medium mb-4">实时预览</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 左侧：欢迎卡片预览 */}
          <div 
            className="relative overflow-hidden rounded-3xl border border-white/5 p-8 md:p-10"
            style={{ backgroundColor: data.heroBgColor || '#1a1c20' }}
          >
            {data.heroBgImageUrl && (
              <img
                src={assetUrl(data.heroBgImageUrl) || ''}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                style={{ opacity: data.heroBgOpacity ?? 0.3 }}
              />
            )}
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#f9cf00]/10 blur-[80px] rounded-full pointer-events-none" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/20 text-[#f9cf00] text-xs mb-5">
                <Sparkles className="w-3 h-3" />
                欢迎来到 Vector Graphics
              </span>
              <h1 className="text-3xl md:text-4xl font-bold leading-tight mb-4">
                一站式 <span className="text-[#f9cf00]">SVG 矢量</span> 创作社区！
              </h1>
              <p className="text-[#f2f2f2]/60 mb-7 max-w-md">
                免费、高质量的图片转 SVG 平台
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f9cf00] text-black font-medium text-sm">
                  <Plus className="w-4 h-4" />
                  发布作品
                </div>
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70">
                  <Dices className="w-4 h-4" />
                </div>
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70">
                  <Flame className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {/* 右侧：公告卡片预览 */}
          <div
            className="relative overflow-hidden rounded-3xl border border-white/10 p-8 md:p-10 backdrop-blur-xl"
            style={{ backgroundColor: data.bgColor, color: data.textColor }}
          >
            {data.bgImageUrl && (
              <img
                src={assetUrl(data.bgImageUrl) || ''}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                style={{ opacity: data.bgOpacity ?? 0.3 }}
              />
            )}
            <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_top_right,rgba(249,207,0,0.15),transparent_60%)] pointer-events-none" />
            <div className="relative h-full flex flex-col justify-end min-h-[200px]">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                公告
              </div>
              <h2 className="text-xl md:text-2xl font-semibold mb-2">
                {data.title || '公告标题'}
              </h2>
              <p className="text-sm leading-relaxed opacity-80 whitespace-pre-wrap">
                {data.content || '公告内容'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 保存按钮 */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#f9cf00] text-black font-medium hover:bg-[#e6bf00] disabled:opacity-60 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          保存公告
        </button>
      </div>

      {heroCropSrc && (
        <ImageCropper
          imageSrc={heroCropSrc}
          aspect={4 / 3}
          onCancel={() => setHeroCropSrc(null)}
          onComplete={async (blob) => {
            setHeroCropSrc(null);
            try {
              const f = new File([blob], 'hero.jpg', { type: 'image/jpeg' });
              const r = await adminUploadAnnouncementImage(f);
              setData({ ...data, heroBgImageUrl: r.url });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : '上传失败');
            }
          }}
        />
      )}

      {cropSrc && (
        <ImageCropper
          imageSrc={cropSrc}
          aspect={16 / 9}
          onCancel={() => setCropSrc(null)}
          onComplete={async (blob) => {
            setCropSrc(null);
            try {
              const f = new File([blob], 'announcement.jpg', { type: 'image/jpeg' });
              const r = await adminUploadAnnouncementImage(f);
              setData({ ...data, bgImageUrl: r.url });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : '上传失败');
            }
          }}
        />
      )}

      {banner && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[80] px-5 py-2.5 rounded-lg bg-[#f9cf00] text-black font-bold text-sm shadow-2xl animate-in fade-in slide-in-from-bottom-4">
          {banner}
        </div>
      )}
    </div>
  );
}
// ==================== 标签 Tab ====================

function TagsTab() {
  const [tags, setTags] = useState<PostTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    adminListTags()
      .then(setTags)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    const n = newName.trim();
    if (!n) return;
    try {
      await adminCreateTag(n);
      setNewName('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建失败');
    }
  };

  const handleDelete = async (tag: PostTag) => {
    const ok = await confirm({
      title: '删除标签',
      message: `删除标签「${tag.name}」？`,
      hint: '作品本身不会被删，仅移除关联',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await adminDeleteTag(tag.id);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-white/40"><Loader2 className="w-5 h-5 animate-spin inline mr-2" />加载中...</div>;
  }

  return (
    <div>
      <div className="glass-card p-4 mb-4 flex items-center gap-3">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
          placeholder="新标签名（1-20 字符）"
          className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        />
        <button
          onClick={handleCreate}
          disabled={!newName.trim()}
          className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#e6bf00] disabled:opacity-40"
        >
          新建标签
        </button>
      </div>

      <div className="glass-card p-5">
        <div className="text-sm text-white/50 mb-4">共 {tags.length} 个标签</div>
        <div className="flex flex-wrap gap-2">
          {tags.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10"
            >
              <span className="text-sm">#{t.name}</span>
              <span className="text-xs text-white/40">{t.usageCount}</span>
              <button
                onClick={() => handleDelete(t)}
                className="p-0.5 rounded hover:bg-red-500/20 text-white/40 hover:text-red-400 transition-colors"
                title="删除"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==================== 举报审核 Tab ====================

function ReportsTab({ onCountChange }: { onCountChange?: () => void }) {
  const [list, setList] = useState<AdminReport[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size] = useState(15);
  const [status, setStatus] = useState('all');
  const [targetType, setTargetType] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 处理弹窗状态
  const [handlingModal, setHandlingModal] = useState<{
    report: AdminReport;
    action: 'resolve_hide' | 'resolve_delete' | 'reject';
  } | null>(null);
  const [handleNote, setHandleNote] = useState('');
  const [submittingHandle, setSubmittingHandle] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminListReports({ status, targetType, keyword, page, size })
      .then((res) => {
        setList(res.items || []);
        setTotal(res.total || 0);
      })
      .catch((err) => setError(err instanceof Error ? err.message : '加载举报列表失败'))
      .finally(() => setLoading(false));
  }, [status, targetType, keyword, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const openHandleModal = (
    report: AdminReport,
    action: 'resolve_hide' | 'resolve_delete' | 'reject'
  ) => {
    setHandleNote('');
    setHandlingModal({ report, action });
  };

  const confirmHandle = async () => {
    if (!handlingModal) return;
    setSubmittingHandle(true);
    try {
      await adminHandleReport(handlingModal.report.id, {
        action: handlingModal.action,
        note: handleNote.trim() || undefined,
      });
      toast.success('举报处理完成，已自动发送站内通知');
      setHandlingModal(null);
      load();
      onCountChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '处理失败');
    } finally {
      setSubmittingHandle(false);
    }
  };

  const handleDeleteRecord = async (reportId: number) => {
    const ok = await confirm({
      title: '删除举报记录',
      message: '确认删除这条举报记录？',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await adminDeleteReport(reportId);
      toast.success('已删除举报记录');
      load();
      onCountChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / size));

  const renderStatusBadge = (s: AdminReport['status']) => {
    if (s === 'pending') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-medium">
          待审核
        </span>
      );
    }
    if (s === 'resolved') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-green-500/15 border border-green-500/30 text-green-400 text-[11px] font-medium">
          已违规处理
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white/50 text-[11px] font-medium">
        已驳回
      </span>
    );
  };

  return (
    <div>
      {/* 筛选栏 */}
      <div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white/5 border border-white/10 focus-within:border-[#f9cf00]/50 transition-colors">
          <Search className="w-4 h-4 text-white/40 shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setKeyword(searchInput.trim());
                setPage(1);
              }
            }}
            placeholder="搜索举报原因关键词..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/30"
          />
          <button
            onClick={() => {
              setKeyword(searchInput.trim());
              setPage(1);
            }}
            className="px-3 py-1 rounded bg-[#f9cf00] text-black text-xs font-medium hover:bg-[#e6bf00]"
          >
            搜索
          </button>
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        >
          <option value="all" className="bg-[#15161a]">全部处理状态</option>
          <option value="pending" className="bg-[#15161a]">待审核</option>
          <option value="resolved" className="bg-[#15161a]">已违规处理</option>
          <option value="rejected" className="bg-[#15161a]">已驳回</option>
        </select>

        <select
          value={targetType}
          onChange={(e) => {
            setTargetType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
        >
          <option value="all" className="bg-[#15161a]">全部目标类型</option>
          <option value="POST" className="bg-[#15161a]">作品举报</option>
          <option value="COMMENT" className="bg-[#15161a]">评论举报</option>
        </select>

        <span className="text-xs text-[#f2f2f2]/50">共 {total} 条举报</span>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-[#f2f2f2]/50">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载中...
        </div>
      ) : list.length === 0 ? (
        <div className="glass-card py-16 text-center text-[#f2f2f2]/40 text-sm">
          暂无匹配的举报记录
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <div key={r.id} className="glass-card p-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                {/* 左侧：举报详情与被举报目标 */}
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-white/40 font-mono">#{r.id}</span>
                    {renderStatusBadge(r.status)}
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                        r.targetType === 'POST'
                          ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                          : 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                      }`}
                    >
                      {r.targetType === 'POST' ? '作品举报' : '评论举报'}
                    </span>
                    <span className="text-xs text-white/45">
                      举报人：
                      <strong className="text-white/80 font-medium">
                        @{r.reporterName || `用户#${r.reporterId}`}
                      </strong>
                    </span>
                    <span className="text-xs text-white/35">
                      {new Date(r.createdAt).toLocaleString('zh-CN')}
                    </span>
                  </div>

                  {/* 举报原因 */}
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/[0.06] border border-rose-500/20 text-sm text-white/90">
                    <span className="text-rose-400 font-medium text-xs mr-1.5">举报理由：</span>
                    {r.reason}
                  </div>

                  {/* 被举报目标卡片 */}
                  <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/10">
                    {r.targetCoverUrl && (
                      <div className="w-10 h-10 rounded-lg bg-black/40 overflow-hidden shrink-0">
                        <img
                          src={assetUrl(r.targetCoverUrl)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-white/45">
                          被举报{r.targetType === 'POST' ? '作品' : '评论'}：
                        </span>
                        {r.targetPostId ? (
                          <Link
                            href={`/community/post/${r.targetPostId}`}
                            className="text-xs font-medium text-[#f9cf00] hover:underline truncate max-w-md"
                          >
                            {r.targetType === 'POST'
                              ? `《${r.targetTitle || '未知作品'}》`
                              : `「${r.targetTitle || '未知评论'}」`}
                          </Link>
                        ) : (
                          <span className="text-xs text-white/60 truncate max-w-md">
                            {r.targetTitle || `#${r.targetId}`}
                          </span>
                        )}
                        {r.targetAuthorName && (
                          <span className="text-xs text-white/45">
                            （作者：@{r.targetAuthorName}）
                          </span>
                        )}
                        {r.targetStatus && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] ${
                              r.targetStatus === 'normal'
                                ? 'bg-green-500/15 text-green-400'
                                : r.targetStatus === 'hidden'
                                ? 'bg-yellow-500/15 text-yellow-400'
                                : 'bg-red-500/15 text-red-400'
                            }`}
                          >
                            当前状态：
                            {r.targetStatus === 'normal'
                              ? '正常展示'
                              : r.targetStatus === 'hidden'
                              ? '已隐藏'
                              : '已删除'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 右侧：审核与处置操作 */}
                <div className="flex items-center gap-2 shrink-0 self-end lg:self-center flex-wrap">
                  {r.status === 'pending' && (
                    <>
                      <button
                        onClick={() => openHandleModal(r, 'resolve_hide')}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-xs font-medium transition-colors flex items-center gap-1"
                        title="判定违规并隐藏该内容，同时通知举报人与作者"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        违规隐藏
                      </button>
                      <button
                        onClick={() => openHandleModal(r, 'resolve_delete')}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 text-xs font-medium transition-colors flex items-center gap-1"
                        title="判定违规并删除该内容，同时通知举报人与作者"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        违规删除
                      </button>
                      <button
                        onClick={() => openHandleModal(r, 'reject')}
                        className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-white/70 hover:bg-white/10 hover:text-white text-xs font-medium transition-colors flex items-center gap-1"
                        title="驳回该举报，内容保持原状并通知举报人"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        驳回举报
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleDeleteRecord(r.id)}
                    className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-white/40 hover:text-red-400 hover:border-red-500/30 transition-colors"
                    title="删除举报记录"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm text-[#f2f2f2]/60">
            第 {page} / {totalPages} 页
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 审核处理确认与备注弹窗 */}
      {handlingModal && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => !submittingHandle && setHandlingModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#15161a] border border-white/10 p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-white mb-2">
              {handlingModal.action === 'resolve_hide' && '确认判定违规并隐藏内容'}
              {handlingModal.action === 'resolve_delete' && '确认判定违规并删除内容'}
              {handlingModal.action === 'reject' && '确认驳回该举报'}
            </h3>
            <p className="text-xs text-white/60 mb-4 leading-relaxed">
              {handlingModal.action === 'resolve_hide' &&
                '系统将把被举报内容设为隐藏状态，并将处理结果通过站内系统通知同步发送给举报人与内容作者。'}
              {handlingModal.action === 'resolve_delete' &&
                '系统将永久删除被举报的违规内容，并将处理结果通过站内系统通知同步发送给举报人与内容作者。'}
              {handlingModal.action === 'reject' &&
                '被举报内容将保持正常展示，系统将向举报人发送审核驳回说明通知。'}
            </p>

            <div className="mb-5">
              <label className="block text-xs text-white/70 mb-1.5">
                管理员处理备注 / 通知说明（选填）
              </label>
              <textarea
                value={handleNote}
                onChange={(e) => setHandleNote(e.target.value.slice(0, 200))}
                rows={3}
                maxLength={200}
                placeholder="填写处理说明（将附带在发送给用户的站内系统通知中）..."
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00]/60 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                onClick={() => setHandlingModal(null)}
                disabled={submittingHandle}
                className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs text-white/80"
              >
                取消
              </button>
              <button
                onClick={confirmHandle}
                disabled={submittingHandle}
                className={`px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                  handlingModal.action === 'resolve_delete'
                    ? 'bg-rose-500 hover:bg-rose-600 text-white'
                    : handlingModal.action === 'resolve_hide'
                    ? 'bg-amber-500 hover:bg-amber-400 text-black'
                    : 'bg-[#f9cf00] hover:bg-[#e6bf00] text-black'
                }`}
              >
                {submittingHandle && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                确认执行
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== 敏感词库与 DFA 合规检测 Tab ====================

function SensitiveWordsTab() {
  const [list, setList] = useState<SensitiveWordItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // 新增词条表单
  const [newWords, setNewWords] = useState('');
  const [newCategory, setNewCategory] = useState('ad');
  const [newStrategy, setNewStrategy] = useState<'REPLACE' | 'REJECT'>('REPLACE');
  const [adding, setAdding] = useState(false);

  // 在线 DFA 检测沙盒
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<SensitiveCheckResult | null>(null);
  const [testing, setTesting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminListSensitiveWords({
      keyword: keyword || undefined,
      category: categoryFilter || undefined,
      page,
      size,
    })
      .then((res) => {
        setList(res.items || []);
        setTotal(res.total || 0);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : '加载敏感词失败'))
      .finally(() => setLoading(false));
  }, [keyword, categoryFilter, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddWords = async () => {
    if (!newWords.trim() || adding) return;
    setAdding(true);
    try {
      const res = await adminAddSensitiveWords({
        word: newWords.trim(),
        category: newCategory,
        strategy: newStrategy,
        enabled: 1,
      });
      toast.success(`成功导入 ${res.added} 个敏感词，DFA 状态机已实时热更新`);
      setNewWords('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleEnabled = async (item: SensitiveWordItem) => {
    try {
      await adminUpdateSensitiveWord(item.id, { enabled: item.enabled === 1 ? 0 : 1 });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleToggleStrategy = async (item: SensitiveWordItem) => {
    const next = item.strategy === 'REJECT' ? 'REPLACE' : 'REJECT';
    try {
      await adminUpdateSensitiveWord(item.id, { strategy: next });
      toast.success(`已切换策略为 ${next === 'REJECT' ? '拦截提交 (REJECT)' : '脱敏替换 (REPLACE)'}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  };

  const handleDeleteWord = async (item: SensitiveWordItem) => {
    const ok = await confirm({
      title: '删除敏感词',
      message: `确定从词库中移除「${item.word}」吗？`,
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await adminDeleteSensitiveWord(item.id);
      toast.success('已删除');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleTestDfa = async () => {
    if (!testText.trim() || testing) return;
    setTesting(true);
    try {
      const res = await adminTestSensitiveWords(testText);
      setTestResult(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '检测失败');
    } finally {
      setTesting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / size));

  return (
    <div className="space-y-6">
      {/* 顶部双栏：左 新增/批量导入词库 + 右 DFA 实时检测沙盒 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 新增敏感词 */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#f9cf00]" />
            添加 / 批量导入敏感词
          </h3>
          <p className="text-xs text-white/45 mb-4">
            支持用逗号、空格或换行分隔一次导入多个词条；添加后自动触发后端 DFA 字典树热重载。
          </p>

          <div className="space-y-3">
            <textarea
              rows={3}
              value={newWords}
              onChange={(e) => setNewWords(e.target.value)}
              placeholder="输入敏感词，支持逗号或换行批量分隔..."
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00] resize-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#15161a] border border-white/10 text-xs text-white outline-none"
              >
                <option value="ad">垃圾广告 (ad)</option>
                <option value="abuse">辱骂攻击 (abuse)</option>
                <option value="contraband">违禁违法 (contraband)</option>
                <option value="porn">低俗色情 (porn)</option>
                <option value="other">其他常规 (other)</option>
              </select>

              <select
                value={newStrategy}
                onChange={(e) => setNewStrategy(e.target.value as 'REPLACE' | 'REJECT')}
                className="px-3 py-2 rounded-xl bg-[#15161a] border border-white/10 text-xs text-white outline-none"
              >
                <option value="REPLACE">脱敏替换为 *** (REPLACE)</option>
                <option value="REJECT">直接阻断并报错 (REJECT)</option>
              </select>

              <button
                onClick={handleAddWords}
                disabled={!newWords.trim() || adding}
                className="ml-auto px-4 py-2 rounded-xl bg-[#f9cf00] text-black text-xs font-semibold hover:bg-[#ffe033] disabled:opacity-40 transition-colors"
              >
                {adding ? '导入中...' : '立即导入词库'}
              </button>
            </div>
          </div>
        </div>

        {/* DFA 实时检测沙盒 */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#f9cf00]" />
            DFA 敏感词状态机实时检测测试
          </h3>
          <p className="text-xs text-white/45 mb-4">
            作品标题/描述/标签、评论、作品评分简评、个人简介提交时均会自动经过此状态机校验。
          </p>

          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleTestDfa();
                }}
                placeholder="输入任意测试文本（如：加微信领免费刷单兼职 或 垃圾废物）..."
                className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00]"
              />
              <button
                onClick={handleTestDfa}
                disabled={!testText.trim() || testing}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white transition-colors"
              >
                {testing ? '检测中...' : '执行检测'}
              </button>
            </div>

            {testResult && (
              <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-white/50">判定结果：</span>
                  {!testResult.passed ? (
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-medium">
                      阻断提交 (触发 REJECT 词条)
                    </span>
                  ) : testResult.hitReplaceWords?.length > 0 ? (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                      自动脱敏放行 (触发 REPLACE 词条)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                      合规通过
                    </span>
                  )}
                </div>
                {(testResult.hitRejectWords?.length > 0 || testResult.hitReplaceWords?.length > 0) && (
                  <div>
                    <span className="text-white/50">命中敏感词：</span>
                    <span className="text-[#f9cf00] font-mono">
                      {[...(testResult.hitRejectWords || []), ...(testResult.hitReplaceWords || [])].join('、')}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-white/50">脱敏后文本：</span>
                  <span className="text-white/90">{testResult.cleanedText}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setKeyword(searchInput.trim());
                setPage(1);
              }
            }}
            placeholder="搜索敏感词..."
            className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00]"
          />
          <button
            onClick={() => {
              setKeyword(searchInput.trim());
              setPage(1);
            }}
            className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#e6bf00]"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#15161a] border border-white/10 text-sm text-white outline-none"
        >
          <option value="">全部分类</option>
          <option value="ad">垃圾广告 (ad)</option>
          <option value="abuse">辱骂攻击 (abuse)</option>
          <option value="contraband">违禁违法 (contraband)</option>
          <option value="porn">低俗色情 (porn)</option>
          <option value="other">其他常规 (other)</option>
        </select>

        <span className="text-xs text-white/45 ml-auto">共 {total} 条敏感词规则</span>
      </div>

      {/* 词库表格 */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-white/40 text-sm">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载敏感词库...
          </div>
        ) : list.length === 0 ? (
          <div className="py-16 text-center text-white/40 text-sm">没有匹配的敏感词规则</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5 text-left text-xs text-white/45">
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">敏感词条</th>
                  <th className="py-3.5 px-4">分类</th>
                  <th className="py-3.5 px-4">拦截策略（点击可切换）</th>
                  <th className="py-3.5 px-4">状态</th>
                  <th className="py-3.5 px-4 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {list.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 text-xs text-white/40 font-mono">#{item.id}</td>
                    <td className="py-3 px-4 font-medium text-white">{item.word}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-xs text-white/75">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleStrategy(item)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                          item.strategy === 'REJECT'
                            ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                            : 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                        }`}
                        title="点击切换策略"
                      >
                        {item.strategy === 'REJECT' ? '阻断提交 (REJECT)' : '脱敏为 *** (REPLACE)'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleEnabled(item)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          item.enabled === 1
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/5 text-white/40 border border-white/10'
                        }`}
                      >
                        {item.enabled === 1 ? '已启用' : '已停用'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDeleteWord(item)}
                        className="p-1.5 rounded-lg text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="删除词条"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm text-[#f2f2f2]/60">
            第 {page} / {totalPages} 页
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// ==================== 操作审计日志 Tab ====================

const AUDIT_MODULE_META: Record<string, { label: string; badgeClass: string }> = {
  USER:         { label: '用户管理', badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  POST:         { label: '作品管理', badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  COMMENT:      { label: '评论管理', badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  REPORT:       { label: '举报审核', badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  SENSITIVE:    { label: '敏感词库', badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  TAG:          { label: '标签管理', badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  ANNOUNCEMENT: { label: '站点公告', badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  SYSTEM:       { label: '系统维护', badgeClass: 'bg-white/10 text-white/75 border-white/20' },
};

const AUDIT_ACTION_META: Record<string, { label: string; tone: 'danger' | 'success' | 'warning' | 'info' }> = {
  USER_BAN:              { label: '封禁用户',     tone: 'danger' },
  USER_UNBAN:            { label: '解封用户',     tone: 'success' },
  USER_DELETE:           { label: '删除用户',     tone: 'danger' },
  POST_HIDE:             { label: '隐藏作品',     tone: 'warning' },
  POST_RESTORE:          { label: '恢复作品',     tone: 'success' },
  POST_DELETE:           { label: '删除作品',     tone: 'danger' },
  COMMENT_HIDE:          { label: '隐藏评论',     tone: 'warning' },
  COMMENT_RESTORE:       { label: '恢复评论',     tone: 'success' },
  COMMENT_DELETE:        { label: '删除评论',     tone: 'danger' },
  REPORT_RESOLVE_HIDE:   { label: '举报违规隐藏', tone: 'warning' },
  REPORT_RESOLVE_DELETE: { label: '举报违规删除', tone: 'danger' },
  REPORT_REJECT:         { label: '驳回举报',     tone: 'info' },
  REPORT_DELETE:         { label: '删除举报记录', tone: 'warning' },
  SENSITIVE_ADD:         { label: '导入敏感词',   tone: 'info' },
  SENSITIVE_UPDATE:      { label: '更新敏感词',   tone: 'warning' },
  SENSITIVE_DELETE:      { label: '删除敏感词',   tone: 'danger' },
  TAG_CREATE:            { label: '新建标签',     tone: 'success' },
  TAG_UPDATE:            { label: '重命名标签',   tone: 'info' },
  TAG_DELETE:            { label: '删除标签',     tone: 'danger' },
  POST_TAG_ADD:          { label: '作品加标签',   tone: 'info' },
  POST_TAG_REMOVE:       { label: '作品移除标签', tone: 'warning' },
  ANNOUNCEMENT_UPDATE:   { label: '更新站点公告', tone: 'info' },
  FILE_MAINTENANCE:      { label: '存储与缩略图', tone: 'info' },
  SYSTEM_INIT:           { label: '系统审计初始化', tone: 'success' },
};

function AuditLogsTab() {
  const [list, setList] = useState<AdminAuditLogItem[]>([]);
  const [stats, setStats] = useState<AdminAuditStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminListAuditLogs({
        module: moduleFilter,
        action: actionFilter,
        keyword,
        page,
        size,
      }),
      adminGetAuditStats(),
    ])
      .then(([pageRes, statsRes]) => {
        setList(pageRes.items || []);
        setTotal(pageRes.total || 0);
        setStats(statsRes);
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : '加载审计日志失败');
      })
      .finally(() => setLoading(false));
  }, [moduleFilter, actionFilter, keyword, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = () => {
    if (list.length === 0) {
      toast.info('当前没有可导出的审计记录');
      return;
    }
    const headers = ['ID', '时间', '管理员', 'IP地址', '所属模块', '操作动作', '操作对象', '详细审计说明'];
    const escapeCsv = (val: string | number | null | undefined) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = list.map((item) => [
      item.id,
      item.createdAt ? new Date(item.createdAt).toLocaleString('zh-CN') : '',
      item.adminUsername,
      item.ipAddress || '127.0.0.1',
      AUDIT_MODULE_META[item.module]?.label || item.module,
      AUDIT_ACTION_META[item.action]?.label || item.action,
      item.targetLabel || '-',
      item.detail || '-',
    ]);
    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`已导出当前页 ${list.length} 条审计记录`);
  };

  const totalPages = Math.max(1, Math.ceil(total / size));

  return (
    <div className="space-y-6">
      {/* 顶部审计统计概览卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4 border border-white/10">
          <div className="text-xs text-white/45 mb-1">累计安全审计记录</div>
          <div className="text-2xl font-bold text-white font-mono">
            {stats ? stats.totalCount : '—'}
          </div>
          <div className="text-[11px] text-white/35 mt-1">
            全量追踪后台治理与配置变更
          </div>
        </div>

        <div className="glass-card p-4 border border-white/10">
          <div className="text-xs text-white/45 mb-1">今日管理操作数</div>
          <div className="text-2xl font-bold text-[#f9cf00] font-mono">
            {stats ? stats.todayCount : '—'}
          </div>
          <div className="text-[11px] text-white/35 mt-1">
            今日零点以来管理员执行的动作
          </div>
        </div>

        <div className="glass-card p-4 border border-white/10">
          <div className="text-xs text-white/45 mb-1">高危/违规处置累计</div>
          <div className="text-2xl font-bold text-rose-400 font-mono">
            {stats ? stats.highRiskCount : '—'}
          </div>
          <div className="text-[11px] text-white/35 mt-1">
            含封禁账号、违规隐藏与永久删除
          </div>
        </div>

        <div className="glass-card p-4 border border-white/10">
          <div className="text-xs text-white/45 mb-2">按模块快速筛选</div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(AUDIT_MODULE_META).map(([modKey, meta]) => {
              const cnt = stats?.moduleCounts?.[modKey] ?? 0;
              const isSelected = moduleFilter === modKey;
              return (
                <button
                  key={modKey}
                  onClick={() => {
                    setModuleFilter(isSelected ? 'all' : modKey);
                    setPage(1);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] border transition-all ${
                    isSelected
                      ? 'bg-[#f9cf00] text-black border-[#f9cf00] font-semibold'
                      : 'bg-white/5 text-white/65 border-white/10 hover:border-white/25'
                  }`}
                >
                  {meta.label} ({cnt})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 筛选与工具栏 */}
      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setKeyword(searchInput.trim());
                setPage(1);
              }
            }}
            placeholder="搜索操作对象、审计详情、管理员或 IP 地址..."
            className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00]"
          />
          <button
            onClick={() => {
              setKeyword(searchInput.trim());
              setPage(1);
            }}
            className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#e6bf00]"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => {
            setModuleFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#15161a] border border-white/10 text-sm text-white outline-none focus:border-[#f9cf00]"
        >
          <option value="all">全部模块</option>
          <option value="USER">用户管理 (USER)</option>
          <option value="POST">作品管理 (POST)</option>
          <option value="COMMENT">评论管理 (COMMENT)</option>
          <option value="REPORT">举报审核 (REPORT)</option>
          <option value="SENSITIVE">敏感词库 (SENSITIVE)</option>
          <option value="TAG">标签管理 (TAG)</option>
          <option value="ANNOUNCEMENT">站点公告 (ANNOUNCEMENT)</option>
          <option value="SYSTEM">系统维护 (SYSTEM)</option>
        </select>

        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-[#15161a] border border-white/10 text-sm text-white outline-none focus:border-[#f9cf00]"
        >
          <option value="all">全部操作类型</option>
          <option value="HIGH_RISK">⚠️ 仅看高危/处置操作</option>
          <option value="USER_BAN">封禁用户</option>
          <option value="USER_UNBAN">解封用户</option>
          <option value="USER_DELETE">删除用户</option>
          <option value="POST_HIDE">隐藏作品</option>
          <option value="POST_DELETE">删除作品</option>
          <option value="COMMENT_HIDE">隐藏评论</option>
          <option value="COMMENT_DELETE">删除评论</option>
          <option value="REPORT_RESOLVE_HIDE">举报审核-违规隐藏</option>
          <option value="REPORT_RESOLVE_DELETE">举报审核-违规删除</option>
          <option value="REPORT_REJECT">举报审核-驳回</option>
          <option value="SENSITIVE_ADD">导入敏感词</option>
          <option value="SENSITIVE_UPDATE">更新敏感词</option>
          <option value="SENSITIVE_DELETE">删除敏感词</option>
          <option value="TAG_CREATE">新建标签</option>
          <option value="TAG_DELETE">删除标签</option>
          <option value="ANNOUNCEMENT_UPDATE">更新站点公告</option>
        </select>

        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={load}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 flex items-center gap-1.5 transition-colors"
            title="刷新审计日志"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 flex items-center gap-1.5 transition-colors"
            title="导出当前页 CSV 报表"
          >
            <Download className="w-3.5 h-3.5 text-[#f9cf00]" />
            导出 CSV
          </button>
          <span className="text-xs text-white/45 pl-1">共 {total} 条</span>
        </div>
      </div>

      {/* 审计日志列表表格 */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-white/45 text-sm">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> 加载操作审计日志...
          </div>
        ) : list.length === 0 ? (
          <div className="py-20 text-center text-white/40 text-sm">
            暂无符合筛选条件的操作审计记录
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5 text-left text-xs text-white/45">
                  <th className="py-3.5 px-4 w-[76px]">ID</th>
                  <th className="py-3.5 px-4 w-[168px]">操作时间</th>
                  <th className="py-3.5 px-4 w-[180px]">管理员 / IP</th>
                  <th className="py-3.5 px-4 w-[116px]">所属模块</th>
                  <th className="py-3.5 px-4 w-[136px]">操作动作</th>
                  <th className="py-3.5 px-4 w-[240px]">操作对象</th>
                  <th className="py-3.5 px-4">详细审计轨迹说明</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {list.map((item) => {
                  const modMeta = AUDIT_MODULE_META[item.module] || {
                    label: item.module,
                    badgeClass: 'bg-white/10 text-white/70 border-white/15',
                  };
                  const actMeta = AUDIT_ACTION_META[item.action] || {
                    label: item.action,
                    tone: 'info' as const,
                  };
                  const toneClass =
                    actMeta.tone === 'danger'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : actMeta.tone === 'warning'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      : actMeta.tone === 'success'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-sky-500/15 text-sky-300 border-sky-500/30';

                  const canLinkPost =
                    item.targetType === 'POST' &&
                    item.targetId != null &&
                    item.action !== 'POST_DELETE' &&
                    item.action !== 'REPORT_RESOLVE_DELETE';

                  return (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 text-xs text-white/40 font-mono">
                        #{item.id}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-white/65 font-mono whitespace-nowrap">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString('zh-CN', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })
                          : '-'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-[#f9cf00]/20 border border-[#f9cf00]/40 flex items-center justify-center text-[11px] font-bold text-[#f9cf00] shrink-0 overflow-hidden">
                            {item.adminAvatar ? (
                              <img
                                src={assetUrl(item.adminAvatar)}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (item.adminUsername || 'A').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white truncate">
                              {item.adminUsername || 'admin'}
                            </div>
                            <div className="text-[10px] text-white/35 font-mono">
                              {item.ipAddress || '127.0.0.1'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-medium ${modMeta.badgeClass}`}
                        >
                          {modMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium ${toneClass}`}
                        >
                          {actMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {canLinkPost ? (
                          <Link
                            href={`/community/post/${item.targetId}`}
                            target="_blank"
                            className="text-xs font-medium text-[#f9cf00] hover:underline line-clamp-1"
                          >
                            {item.targetLabel || `作品 #${item.targetId}`}
                          </Link>
                        ) : (
                          <span className="text-xs font-medium text-white/85 line-clamp-1">
                            {item.targetLabel || '-'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-white/65 leading-relaxed">
                        {item.detail || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm text-[#f2f2f2]/60">
            第 {page} / {totalPages} 页
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}