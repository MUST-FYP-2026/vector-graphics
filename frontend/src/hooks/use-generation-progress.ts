'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MIN_PROGRESS_MS, PROGRESS_FINISH_BUFFER_MS } from '@/lib/constants';

export interface UseGenerationProgressOptions {
  /** 最小展示时长（毫秒），默认 MIN_PROGRESS_MS */
  minMs?: number;
  /** 进度到 100% 后的缓冲时长（毫秒），默认 PROGRESS_FINISH_BUFFER_MS */
  finishBufferMs?: number;
  /** 进度爬升：前 rampMs 毫秒线性爬到 rampTarget */
  rampMs?: number;
  rampTarget?: number;
  /** 后段爬升：从 rampTarget 到 softCeiling 的时长（毫秒），默认 20000 */
  postRampMs?: number;
  /** 软上限（默认 90），避免等待接口期间假进度冲到 100 */
  softCeiling?: number;
  /** 更新间隔（毫秒），默认 200 */
  tickMs?: number;
}

export interface UseGenerationProgressResult {
  /** 0~100 */
  progress: number;
  /** 是否显示进度层（对应原 showProgress） */
  visible: boolean;
  /**
   * 启动进度条（异步：先隐藏 50ms 再显示，让 ParticleProgress 重新挂载）。
   * 可传 estimateSec（预估总耗时，秒）：传了则按它线性爬升到软上限，
   * 适合分钟级任务（如 SuperSVG 20-35 分钟）；不传则沿用内部分段曲线。
   */
  start: (opts?: { estimateSec?: number }) => Promise<void>;
  /** 完成：等 minMs 保底 → 100 → 等 finishBufferMs。返回后调用方 setResult */
  complete: () => Promise<void>;
  /** 关闭：无论成功重组完成 / 失败 / 取消，都调它 */
  close: () => void;
  /** 单独清 timer（一般不用） */
  clearTimer: () => void;
}

/**
 * 抽取三处工具页（image-to-svg / image-upscale / svg-to-png-panel）共用的进度条逻辑。
 *
 * 生命周期：
 *   start() → 进度从 0 爬到软上限（默认 90）
 *   complete() → 保底 minMs → 100 → 等 finishBufferMs（给粒子动画看 100%）
 *   close() → 隐藏 + 清理 timer
 *
 * 与 ParticleProgress 配合：complete() 后父组件 setResult，
 * 粒子重组完成时由 ParticleProgress 调 onRegatherComplete → 调用方 close()。
 *
 * 2026-10-16 新增。
 */
export function useGenerationProgress(
  opts: UseGenerationProgressOptions = {}
): UseGenerationProgressResult {
  const {
    minMs = MIN_PROGRESS_MS,
    finishBufferMs = PROGRESS_FINISH_BUFFER_MS,
    rampMs = 5000,
    rampTarget = 60,
    postRampMs = 20000,
    softCeiling = 90,
    tickMs = 200,
  } = opts;

  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const startTimeRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  /** 本轮任务的预估总耗时（秒）；>0 时按它线性推进，0 表示用分段曲线 */
  const estimateSecRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(async (startOpts?: { estimateSec?: number }) => {
    setProgress(0);
    setVisible(false);
    clearTimer();
    estimateSecRef.current = startOpts?.estimateSec ?? 0;
    // 让 React 卸载进度层，再重新挂载 ParticleProgress（重置内部粒子状态）
    await new Promise((r) => setTimeout(r, 50));
    setVisible(true);
    startTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 99.9) return 99.9;
        const elapsed = Date.now() - startTimeRef.current;
        
        // 传了预估耗时：按它线性爬到软上限，分钟级任务也能平滑推进
        if (estimateSecRef.current > 0) {
          return Math.min(softCeiling, (elapsed / (estimateSecRef.current * 1000)) * softCeiling);
        }

        if (elapsed < 5000) {
          // 前 5 秒：快速到 50%
          return Math.min(50, (elapsed / 5000) * 50);
        } else if (elapsed < 20000) {
          // 5-20 秒：从 50% 到 80%
          return 50 + ((elapsed - 5000) / 15000) * 30;
        } else if (elapsed < 60000) {
          // 20-60 秒：从 80% 到 95%
          return 80 + ((elapsed - 20000) / 40000) * 15;
        } else {
          // 超过 60 秒：每 5 秒加 0.5%，无限逼近 99%
          const extra = ((elapsed - 60000) / 5000) * 0.5;
          return Math.min(99, 95 + extra);
        }
      });
    }, 50);
  }, [clearTimer, rampMs, rampTarget, postRampMs, softCeiling, tickMs]);

  const complete = useCallback(async () => {
    const elapsed = Date.now() - startTimeRef.current;
    const remaining = Math.max(0, minMs - elapsed);
    if (remaining > 0) {
      await new Promise((r) => setTimeout(r, remaining));
    }
    setProgress(100);
    await new Promise((r) => setTimeout(r, finishBufferMs));
    clearTimer();
  }, [clearTimer, minMs, finishBufferMs]);

  const close = useCallback(() => {
    clearTimer();
    setVisible(false);
    setProgress(0);
  }, [clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  return { progress, visible, start, complete, close, clearTimer };
}
