'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Heart,
  Star,
  MessageSquare,
  Info,
  CheckCheck,
  Loader2,
  GitFork,
  Award,
  UserPlus,
} from 'lucide-react';
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type NotificationItem,
} from '@/lib/api/notifications';
import { assetUrl } from '@/lib/api/client';

export function NotificationMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // 定时与初始化获取未读数量
  const fetchUnread = async () => {
    try {
      const res = await getUnreadNotificationCount();
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // 忽略未登录或网络波动错误
    }
  };

  useEffect(() => {
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    return () => clearInterval(timer);
  }, []);

  // 打开菜单时加载列表
  const loadList = async () => {
    setLoading(true);
    try {
      const res = await getNotifications(1, 20);
      setNotifications(res.items || []);
    } catch {
      // 忽略错误
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    if (!open) {
      loadList();
    }
    setOpen((v) => !v);
  };

  // 点击外部关闭
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // 标为全部已读
  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: 1 })));
      setUnreadCount(0);
    } catch {}
  };

  // 点击某条通知
  const handleClickItem = async (n: NotificationItem) => {
    if (n.isRead === 0) {
      markNotificationAsRead(n.id).catch(() => {});
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: 1 } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);

    if (n.targetType === 'POST' && n.targetId) {
      router.push(`/community/post/${n.targetId}`);
    } else if ((n.type === 'FOLLOW' || n.targetType === 'USER') && n.actor?.username) {
      router.push(`/profile/${n.actor.username}`);
    }
  };

  const renderIcon = (type: string) => {
    switch (type) {
      case 'LIKE':
        return <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
      case 'FAVORITE':
        return <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      case 'COMMENT':
        return <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
      case 'RATING':
        return <Award className="w-3.5 h-3.5 text-[#f9cf00] shrink-0" />;
      case 'FORK':
        return <GitFork className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
      case 'FOLLOW':
        return <UserPlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      default:
        return <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={handleToggle}
        className="relative p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-[var(--btn-secondary-bg)] transition-colors"
        title="通知"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#f9cf00] text-black text-[10px] font-bold leading-none shadow">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden z-50 animate-fadeIn">
          {/* 顶栏 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white">站内通知</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#f9cf00]/15 text-[#f9cf00] text-[11px] font-medium">
                  {unreadCount} 未读
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-white/50 hover:text-[#f9cf00] transition-colors flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                全部已读
              </button>
            )}
          </div>

          {/* 列表区 */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-white/5">
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-white/40">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-xs">加载通知中...</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-white/40">
                <Bell className="w-7 h-7 stroke-[1.5] text-white/20" />
                <span className="text-xs">暂无新通知</span>
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleClickItem(n)}
                  className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 hover:bg-white/5 ${
                    n.isRead === 0 ? 'bg-[#f9cf00]/[0.03]' : ''
                  }`}
                >
                  {/* 头像或类型图标 */}
                  <div className="relative shrink-0">
                    <div className="w-8 h-8 rounded-full bg-white/10 overflow-hidden flex items-center justify-center text-xs font-bold text-white/80">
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
                    <div className="absolute -bottom-1 -right-1 p-0.5 rounded-full bg-[#15161a]">
                      {renderIcon(n.type)}
                    </div>
                  </div>

                  {/* 文本内容 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-medium text-white/90 truncate">
                        {n.actor?.username || '系统通知'}
                      </span>
                      <span className="text-[10px] text-white/40 shrink-0">
                        {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <p className="text-xs text-white/70 line-clamp-2 leading-relaxed">
                      {n.content || n.title}
                    </p>
                  </div>

                  {/* 未读蓝点 */}
                  {n.isRead === 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f9cf00] mt-1 shrink-0" />
                  )}
                </button>
              ))
            )}
          </div>

          {/* 底部查看全部 */}
          <div className="p-2.5 border-t border-white/5 bg-white/[0.02] text-center">
            <button
              onClick={() => {
                setOpen(false);
                router.push('/my/notifications');
              }}
              className="text-xs text-white/60 hover:text-[#f9cf00] transition-colors"
            >
              查看全部消息通知中心 →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
