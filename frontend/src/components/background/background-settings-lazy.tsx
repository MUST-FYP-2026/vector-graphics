'use client';

import dynamic from 'next/dynamic';

/**
 * BackgroundSettings 的懒加载包装。
 *
 * 2026-10-16 新增：
 * - 原背景设置抽屉 28KB，用户点开才用，不必要进首屏 bundle
 * - layout.tsx 是 Server Component，不能直接用 dynamic(..., { ssr: false })
 * - 用本 Client Component 包一层
 */
const Inner = dynamic(
  () => import('./background-settings').then((m) => m.BackgroundSettings),
  { ssr: false, loading: () => null }
);

export function BackgroundSettingsLazy() {
  return <Inner />;
}