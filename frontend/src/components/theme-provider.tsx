'use client';
import * as React from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

/**
 * 主题 Provider 包装器。
 * 用 React.ComponentProps 推导 props 类型，避免 next-themes@0.4 移除 dist/types 导出导致的构建错误。
 */
export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
