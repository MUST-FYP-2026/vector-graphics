'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { useAuthStore } from '@/stores/auth-store';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  clearReadNotifications,
  type NotificationItem,
} from '@/lib/api/notifications';
import { assetUrl } from '@/lib/api/client';
import {
  Bell,
  Heart,
  Star,
  MessageSquare,
  Award,
  GitFork,
  Info,
  CheckCheck,
  Trash2,
  Check,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  UserPlus,
} from 'lucide-react';

const TABS: { key: string; label: string; icon: typeof Bell }[] = [
  { key: 'ALL', label: '全部', icon: Bell },
  { key: 'LIKE', label: '点赞', icon: Heart },
  { key: 'FAVORITE', label: '收藏', icon: Star },
  { key: 'COMMENT', label: '评论', icon: MessageSquare },
  { key: 'RATING', label: '评价', icon: Award },
  { key: 'FORK', label: '二次创作', icon: GitFork },
  { key: 'FOLLOW', label: '新增关注', icon: UserPlus },
  { key: 'SYSTEM', label: '系统通知', icon: Info },
];

export default function NotificationsPage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthStore((s) => s.hydrated);

  const [activeTab, setActiveTab] = useState('ALL');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 15;

  // 认证保护
  useEffect(() => {
    if (hydrated && !token) {
      router.replace('/login?redirect=' + encodeURIComponent('/my/notifications'));
    }
  }, [hydrated, token, router]);

  const loadData = async (targetPage = page, tab = activeTab) => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await getNotifications(targetPage, pageSize, tab === 'ALL' ? undefined : tab);
      setNotifications(res.items || []);
      setTotal(res.total || 0);
    } catch {
      // 忽略错误
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadData(page, activeTab);
    }
  }, [token, page, activeTab]);

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    setPage(1);
  };

  // 单条标为已读
  const handleMarkOneRead = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRead: 1 } : item))
      );
    } catch {}
  };

  // 单条删除
  const handleDeleteOne = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await deleteNotification(id);
      setNotifications((prev) => prev.filter((item) => item.id !== id));
      setTotal((t) => Math.max(0, t - 1));
    } catch {}
  };

  // 全部已读
  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: 1 })));
    } catch {}
  };

  // 清空已读
  const handleClearRead = async () => {
    if (!confirm('确定清空所有已读通知吗？')) return;
    try {
      await clearReadNotifications();
      loadData(1, activeTab);
    } catch {}
  };

  // 点击某条通知，已读并跳转
  const handleClickItem = async (n: NotificationItem) => {
    if (n.isRead === 0) {
      markNotificationAsRead(n.id).catch(() => {});
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: 1 } : item))
      );
    }

    if (n.targetType === 'POST' && n.targetId) {
      router.push(`/community/post/${n.targetId}`);
    } else if ((n.type === 'FOLLOW' || n.targetType === 'USER') && n.actor?.username) {
      router.push(`/profile/${n.actor.username}`);
    }
  };

  const renderBadge = (type: string) => {
    switch (type) {
      case 'LIKE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <Heart className="w-3 h-3 fill-rose-400/20" /> 点赞
          </span>
        );
      case 'FAVORITE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Star className="w-3 h-3 fill-amber-400/20" /> 收藏
          </span>
        );
      case 'COMMENT':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <MessageSquare className="w-3 h-3" /> 评论
          </span>
        );
      case 'RATING':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f9cf00]/15 text-[#f9cf00] border border-[#f9cf00]/30">
            <Award className="w-3 h-3" /> 评价
          </span>
        );
      case 'FORK':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30">
            <GitFork className="w-3 h-3" /> 二次创作
          </span>
        );
      case 'FOLLOW':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            <UserPlus className="w-3 h-3" /> 新增关注
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Info className="w-3 h-3" /> 系统
          </span>
        );
    }
  };

  const totalPages = Math.ceil(total / pageSize);
  const unreadCount = notifications.filter((n) => n.isRead === 0).length;

  if (!hydrated || !token) {
    return (
      <>
        <Header />
        <main className="min-h-screen flex items-center justify-center text-white/40">
          <Loader2 className="w-6 h-6 animate-spin" />
        </main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="min-h-screen pt-20 pb-20 px-4 sm:px-6 max-w-5xl mx-auto">
        {/* 顶部标题栏与快捷操作 */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#f9cf00]/10 border border-[#f9cf00]/20 flex items-center justify-center text-[#f9cf00]">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                消息通知中心
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#f9cf00] text-black text-xs font-bold">
                    {unreadCount} 未读
                  </span>
                )}
              </h1>
              <p className="text-xs text-white/50 mt-0.5">
                实时接收来自社区作品的点赞、收藏、评论、评分与二次创作通知
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleMarkAllRead}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#f9cf00]" />
              全部已读
            </button>
            <button
              onClick={handleClearRead}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/10 border border-white/10 hover:border-rose-500/30 text-xs text-white/60 hover:text-rose-400 transition-colors flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清空已读
            </button>
          </div>
        </div>

        {/* 分类 Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-6 border-b border-white/10 scrollbar-none">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#f9cf00] text-black font-semibold shadow-md shadow-[#f9cf00]/20'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 通知列表 */}
        <div className="glass-card overflow-hidden">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-white/40">
              <Loader2 className="w-6 h-6 animate-spin text-[#f9cf00]" />
              <span className="text-xs">加载通知中...</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-white/40">
              <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/20">
                <Bell className="w-6 h-6 stroke-[1.5]" />
              </div>
              <p className="text-sm text-white/70">暂无相关通知</p>
              <p className="text-xs text-white/40">去社区逛逛或在画板上创作新作品吧！</p>
              <Link
                href="/community"
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-xs font-medium text-[#f9cf00] hover:bg-[#f9cf00]/20 transition-colors"
              >
                探索社区广场 <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleClickItem(n)}
                  className={`p-4 sm:p-5 flex items-start gap-3.5 sm:gap-4 transition-colors cursor-pointer group hover:bg-white/[0.04] ${
                    n.isRead === 0 ? 'bg-[#f9cf00]/[0.02]' : ''
                  }`}
                >
                  {/* 用户头像 / 发起者 */}
                  <div className="w-10 h-10 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-sm font-bold text-white shrink-0 overflow-hidden">
                    {n.actor?.avatarUrl ? (
                      <img
                        src={assetUrl(n.actor.avatarUrl)}
                        alt={n.actor.username}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (n.actor?.username?.[0] || 'V').toUpperCase()
                    )}
                  </div>

                  {/* 通知主体 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-semibold text-white/95">
                        {n.actor?.username || '系统公告'}
                      </span>
                      {renderBadge(n.type)}
                      <span className="text-xs text-white/40 ml-auto">
                        {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-white/80 leading-relaxed mb-1.5">
                      {n.content || n.title}
                    </p>

                    {n.targetType === 'POST' && n.targetId && (
                      <div className="inline-flex items-center gap-1 text-[11px] text-[#f9cf00]/90 hover:underline">
                        <span>点击查看对应作品详情</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    )}
                  </div>

                  {/* 状态与单条操作按钮 */}
                  <div className="flex items-center gap-1 self-center shrink-0">
                    {n.isRead === 0 && (
                      <button
                        onClick={(e) => handleMarkOneRead(n.id, e)}
                        className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-[#f9cf00] transition-colors"
                        title="标为已读"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={(e) => handleDeleteOne(n.id, e)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-rose-400 transition-colors"
                      title="删除通知"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {n.isRead === 0 && (
                      <span className="w-2 h-2 rounded-full bg-[#f9cf00] shrink-0 ml-1" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 分页控制 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 text-xs text-white/50">
            <span>
              第 {page} / {totalPages} 页，共 {total} 条通知
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-30 transition-colors flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> 上一页
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-30 transition-colors flex items-center gap-1"
              >
                下一页 <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
