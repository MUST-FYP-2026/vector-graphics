'use client';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * 主题切换按钮（下拉菜单内一行）。
 * - 用 CSS 变量语义类，不依赖 dark: 前缀
 * - 开关小圆点始终白色，背景色区分暗/亮状态
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const isDark = theme === 'dark';

  return (
    <button
      onClick={(e) => { e.preventDefault(); setTheme(isDark ? 'light' : 'dark'); }}
      className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-foreground/80 hover:bg-[var(--btn-secondary-bg)] hover:text-foreground rounded-lg transition-colors"
    >
      <span className="flex items-center gap-3 leading-none">
        {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-blue-500" />}
        {isDark ? '暗色模式' : '亮色模式'}
      </span>
      <div className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${isDark ? 'bg-[#f9cf00]/80' : 'bg-blue-500'}`}>
        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${isDark ? 'translate-x-1' : 'translate-x-4.5'}`} />
      </div>
    </button>
  );
}
