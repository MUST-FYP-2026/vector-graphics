'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { Loader2, ShieldAlert } from 'lucide-react';

/**
 * 管理员守卫。
 * <p>
 * - 未登录 → 跳登录
 * - 已登录但不是 admin → 显示"无权访问"
 */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useAuthStore((s) => s.hydrated);
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!hydrated) return;
    if (!token) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [hydrated, token, router, pathname]);

  // 未 hydrate
  if (!hydrated || !token) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[#f2f2f2]/50">
        <div className="flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin" />
          加载中...
        </div>
      </div>
    );
  }

  // 已登录但不是 admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-[#f2f2f2]/60">
        <ShieldAlert className="w-16 h-16 text-red-400/60" />
        <h1 className="text-2xl font-bold text-white">无权访问</h1>
        <p className="text-sm">这个页面只有管理员可以访问</p>
        <a href="/" className="btn-primary mt-2">返回首页</a>
      </div>
    );
  }

  return <>{children}</>;
}