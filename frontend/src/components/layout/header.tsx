'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useBackgroundStore } from '@/stores/background-store';
import { assetUrl } from '@/lib/api/client';
import { NotificationMenu } from './notification-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { Sparkles, User, LogOut, ChevronDown, Search, Palette, Shield, Bell, Menu, X } from 'lucide-react';

type NavChild = { href: string; label: string; desc: string };
type NavItem = { href: string; label: string; children?: NavChild[] };

const NAV_ITEMS: NavItem[] = [
  {
    href: '/tools',
    label: 'SVG 工作台',
    children: [
      {
        href: '/tools/image-to-svg?tab=img2svg',
        label: '图片转 SVG',
        desc: '上传图片，一键生成矢量图形',
      },
      {
        href: '/tools/batch-convert',
        label: '批量转 SVG',
        desc: '最多 20 张并发矢量化与 ZIP 打包',
      },
      {
        href: '/tools/svg-benchmark',
        label: '质量评测与压缩',
        desc: 'PSNR/SSIM 热力图对比与 SVG 瘦身',
      },
      {
        href: '/tools/image-to-svg?tab=svg2png',
        label: 'SVG 转 PNG',
        desc: '导出为位图，支持多倍分辨率',
      },
    ],
  },
  { href: '/tools/image-upscale', label: 'AI 放大' },
  { href: '/tools/svg-editor', label: 'SVG 编辑' },
  { href: '/tools/svg-canvas', label: 'SVG 画板' },
  { href: '/tools/scene-composer', label: '场景合成' },
  { href: '/tools/word-as-image', label: '语义排版' },
  { href: '/developer', label: '开放平台' },
  { href: '/community', label: '社区' },
  { href: '/my/files', label: '我的文件' },
];

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout, hydrated } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const openBgDrawer = useBackgroundStore((s) => s.openDrawer);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    router.push('/');
  };

  const isActive = (href: string) => {
    // 工作台只在恰好 /tools 时高亮（避免子页面同时高亮多个）
    if (href === '/tools') return pathname === '/tools';
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/90 dark:bg-black/70 border-b border-gray-200 dark:border-white/5">
      <div className="w-full px-4 h-16 flex items-center justify-between">
        {/* 左侧：Logo + 导航 */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 text-base font-semibold shrink-0 text-foreground">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-black" />
            </div>
            <span className="hidden sm:inline">Vector Graphics</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              const hasChildren = item.children && item.children.length > 0;
              return (
                <div key={item.href} className="relative group/nav">
                  <Link
                    href={item.href}
                    className={`relative flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[var(--btn-secondary-bg)] text-foreground'
                        : 'text-foreground/80 hover:text-foreground hover:bg-[var(--btn-secondary-bg)]'
                    }`}
                  >
                    {item.label}
                    {hasChildren && (
                      <ChevronDown className="w-3 h-3 opacity-60 group-hover/nav:rotate-180 transition-transform" />
                    )}
                    {active && (
                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-[#f9cf00]" />
                    )}
                  </Link>

                  {hasChildren && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2 opacity-0 invisible group-hover/nav:opacity-100 group-hover/nav:visible transition-all duration-150 z-50">
                      <div className="bg-white dark:bg-[#15161a] border border-gray-200 dark:border-white/10 shadow-2xl rounded-xl p-1.5 min-w-[140px]">
                        {item.children!.map((child) => (
                          <Link
                            key={child.href}
                            href={child.href}
                            className="flex items-center justify-center px-4 py-2.5 rounded-lg hover:bg-[var(--btn-secondary-bg)] transition-colors text-center whitespace-nowrap"
                          >
                            <span className="text-sm text-foreground font-medium">
                              {child.label}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* 右侧：搜索图标 + 通知 + 用户区 */}
        <div className="flex items-center gap-3 text-sm">
          {/* 移动端菜单按钮 */}
          <button
            className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-[var(--btn-secondary-bg)] transition-colors"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link
            href="/community/search"
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-[var(--btn-secondary-bg)] transition-colors"
            title="搜索社区"
          >
            <Search className="w-4 h-4" />
          </Link>

          {hydrated && user && <NotificationMenu />}

          {hydrated && user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-1.5 py-1.5 pr-2.5 rounded-full bg-[var(--btn-secondary-bg)] border border-gray-200 dark:border-white/10 hover:bg-[var(--btn-secondary-bg)] transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-xs font-bold overflow-hidden">
                  {user.avatarUrl ? (
                    <img src={assetUrl(user.avatarUrl)} alt={user.username} className="w-full h-full object-cover" />
                  ) : (
                    user.username[0].toUpperCase()
                  )}
                </div>
                <span className="text-foreground/90 max-w-[100px] truncate">{user.username}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-white dark:bg-[#15161a] border border-gray-200 dark:border-white/10 shadow-2xl overflow-hidden">
                  <div className="px-4 py-4 border-b border-gray-200 dark:border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black font-bold text-lg overflow-hidden">
                        {user.avatarUrl ? (
                          <img src={assetUrl(user.avatarUrl)} alt={user.username} className="w-full h-full object-cover" />
                        ) : (
                          user.username[0].toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate text-foreground">{user.username}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-2">
                    <Link
                      href={`/profile/${user.username}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-[var(--btn-secondary-bg)] hover:text-foreground transition-colors"
                    >
                      <User className="w-4 h-4" />
                      个人主页
                    </Link>

                    <Link
                      href="/my/notifications"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-[var(--btn-secondary-bg)] hover:text-foreground transition-colors"
                    >
                      <Bell className="w-4 h-4" />
                      消息通知
                    </Link>

                    {user.role === 'admin' && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-[var(--btn-secondary-bg)] hover:text-foreground transition-colors"
                      >
                        <Shield className="w-4 h-4" />
                        管理后台
                      </Link>
                    )}
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        openBgDrawer();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-[var(--btn-secondary-bg)] hover:text-foreground transition-colors"
                    >
                      <Palette className="w-4 h-4" />
                      背景设置
                    </button>
                    <ThemeToggle />
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground/80 hover:bg-[var(--btn-secondary-bg)] hover:text-foreground transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      退出登录
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : hydrated ? (
            <>
              <Link
                href="/login"
                className="px-4 py-1.5 rounded-full text-foreground/90 hover:text-foreground transition-colors"
              >
                登录
              </Link>
              <Link href="/register" className="btn-primary">注册</Link>
            </>
          ) : null}
        </div>
      </div>

      {/* 移动端下拉菜单 */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-16 left-0 w-full bg-white dark:bg-[#15161a] border-b border-gray-200 dark:border-white/10 shadow-2xl flex flex-col p-4 gap-2 z-50">
          <Link href="/tools/image-to-svg" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">图片转 SVG</Link>
          <Link href="/tools/image-upscale" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">AI 放大</Link>
          <Link href="/tools/svg-editor" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">SVG 编辑</Link>
          <Link href="/tools/svg-canvas" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">SVG 画板</Link>
          <Link href="/tools/scene-composer" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">场景合成</Link>
          <Link href="/tools/word-as-image" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">语义排版</Link>
          <Link href="/developer" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">开放平台</Link>
          <Link href="/community" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">社区</Link>
          <Link href="/my/files" onClick={() => setIsMobileMenuOpen(false)} className="px-4 py-3 rounded-lg hover:bg-[var(--btn-secondary-bg)] text-sm text-foreground">我的文件</Link>
        </div>
      )}
    </header>
  );
}
