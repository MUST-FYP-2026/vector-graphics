'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { usePathname } from 'next/navigation';
import { useBackgroundStore, type BackgroundParams } from '@/stores/background-store';

interface Props {
  /**
   * 覆盖参数。
   * - 传了就用它渲染（用于抽屉里的独立预览窗）
   * - 不传就读全局 store 的 draft ?? params
   */
  overrideParams?: BackgroundParams;

  /** 是否使用低画质（小预览窗开启可省性能） */
  lowQuality?: boolean;

  /** 自定义容器样式（用于抽屉里的小预览窗） */
  style?: React.CSSProperties;
}

/**
 * 全屏 / 局部背景吸引子动画。
 * <p>
 * 主背景读取策略：draft ?? params
 * - 抽屉未打开：draft = null → 用已保存的 params
 * - 抽屉打开：draft 存在 → 实时跟随 draft（参数改动立即生效）
 * - 点"保存并应用"：draft 写入 params，draft 清空，无缝切换
 * - 点"不保存"：draft 清空 → 自动回滚到 params
 */
export function AttractorBackground({ overrideParams, lowQuality, style }: Props = {}) {
  const pathname = usePathname();
  const hideForHome = !overrideParams && pathname === '/';
  const { theme, resolvedTheme } = useTheme();
  const currentTheme = resolvedTheme || theme || 'dark';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<{
    updateParams: (p: unknown) => void;
    dispose: () => void;
  } | null>(null);

  // 主背景：优先 draft，否则 params
  const storeParams = useBackgroundStore((s) => s.params);
  const params = overrideParams ?? storeParams;
  const enabled = params.enabled && !hideForHome;
  const systemKey = params.systemKey;

  // 首次挂载 / 启停切换 / 系统切换时重建引擎
  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;

    // 延后引擎初始化：等主内容先渲染，提升首屏速度
    const startEngine = async () => {
      if (cancelled) return;
      const mod = await import('./attractor-engine');
      if (cancelled) return;

      const state = useBackgroundStore.getState();
      const current = overrideParams ?? state.params;

      const renderParams = lowQuality
        ? { ...current, trailLength: Math.min(current.trailLength, 1500) }
        : current;

      const isDarkDom = document.documentElement.classList.contains('dark');
      const engine = new mod.AttractorEngine(container, renderParams, !isDarkDom);
      engine.setTheme(currentTheme);
      engineRef.current = engine as unknown as typeof engineRef.current;
    };

    // 优先 requestIdleCallback（浏览器空闲时），fallback 250ms
    const hasIdleCallback =
      typeof window !== 'undefined' &&
      typeof (window as unknown as { requestIdleCallback?: unknown }).requestIdleCallback === 'function';

    if (hasIdleCallback) {
      idleId = (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number })
        .requestIdleCallback(() => { void startEngine(); }, { timeout: 1500 });
    } else {
      timeoutId = window.setTimeout(() => { void startEngine(); }, 250);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, systemKey, params.antialias, params.pixelRatio, theme]);

  // 监听主题变化，通知引擎变色
  useEffect(() => {
    if (engineRef.current) {
      const isDarkDom = document.documentElement.classList.contains('dark');
      (engineRef.current as any).setTheme(isDarkDom ? 'dark' : 'light');
    }
  }, [currentTheme]);

  // 参数变化时更新引擎（不重建）
  useEffect(() => {
    if (!enabled) return;
    if (!engineRef.current) return;
    const next = lowQuality
      ? { ...params, trailLength: Math.min(params.trailLength, 1500) }
      : params;
    engineRef.current.updateParams(next);
  }, [enabled, params, lowQuality]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -1,
        pointerEvents: 'none',
        overflow: 'hidden',
        background: 'transparent',
        display: enabled ? 'block' : 'none',
        ...style,
      }}
    />
  );
}
