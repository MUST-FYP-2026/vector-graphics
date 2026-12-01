'use client';

import { toast } from '@/lib/toast-store';

/**
 * 全屏图片查看器（双 Canvas 交替渲染）。
 *
 * 核心策略：
 * - 打开时：把 SVG 光栅化到 Canvas A（位图）
 * - 交互中：只改 Canvas 的 transform → 走 GPU 位图缓存 → 丝滑
 * - 停手 1 秒后：后台把 SVG 按新分辨率光栅化到 Canvas B → 淡入 → 交换角色
 * - 拖拽只改位置，不触发重光栅化
 *
 * 为什么用 Canvas 而不是直接 <img> SVG：
 * Chrome 对 <img src="xxx.svg"> 不做 GPU 缓存，每次 transform 都重光栅化 → 卡。
 * Canvas 是位图，transform 走 GPU 纹理采样 → 快。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, X, Download, Maximize2, Loader2 } from 'lucide-react';
import { downloadFile } from '@/lib/utils';
import { SaveNameDialog } from '@/components/save-name-dialog';

interface Props {
  src: string;
  alt?: string;
  downloadUrl?: string;
  downloadFilename?: string;
  onClose: () => void;
}

// ============ 常量 ============
/** 停手后多久开始光栅化 */
const SETTLE_DELAY = 1000;
/** Canvas 单边像素上限 */
const CANVAS_MAX_SIDE = 8192;
/** Canvas 面积上限（约 33M 像素） */
const CANVAS_MAX_AREA = 8192 * 4096;
/** 高清层淡入时长 */
const FADE_MS = 180;
/** 缩放上下限 */
const MIN_SCALE = 0.05;
const MAX_SCALE = 50;
/** 初始显示的最大边长（px） */
const INITIAL_MAX_SIDE = 800;

function deriveFilename(url: string): string {
  try {
    const path = url.split('?')[0].split('#')[0];
    const lastSlash = path.lastIndexOf('/');
    return lastSlash >= 0 ? path.slice(lastSlash + 1) : path || 'download';
  } catch {
    return 'download';
  }
}

export function ImageViewer({ src, alt, downloadUrl, downloadFilename, onClose }: Props) {
  const isVector = (() => {
    try { return new URL(src, typeof window === 'undefined' ? 'http://localhost' : window.location.href).pathname.toLowerCase().endsWith('.svg'); }
    catch { return src.toLowerCase().split('?')[0].endsWith('.svg'); }
  })();
  const [displayScale, setDisplayScale] = useState(1);
  const [vectorSize, setVectorSize] = useState({ w: 800, h: 600 });
  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** 是否显示命名对话框 */
  const [showNameDialog, setShowNameDialog] = useState(false);

  // ============ 源图 / 尺寸 ============
  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const baseSizeRef = useRef({ w: 800, h: 600 });

  // ============ 双 Canvas 交替 ============
  const canvasARef = useRef<HTMLCanvasElement>(null);
  const canvasBRef = useRef<HTMLCanvasElement>(null);
  const vectorImgRef = useRef<HTMLImageElement>(null);
  const stageIsARef = useRef(true);

  // ============ 交互状态（走 ref，不触发 React 渲染） ============
  const scaleRef = useRef(1);
  const posRef = useRef({ x: 0, y: 0 });

  // ============ 定时器 ============
  const settleTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  // ============ 容器 / 拖拽 ============
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const lastPointRef = useRef({ x: 0, y: 0 });

  // ============ 初始化标记 ============
  const initDoneRef = useRef(false);

  // ============ 记录已渲染的最高清晰度（避免缩小时重复渲染） ============
  const maxRasterizedScaleRef = useRef(1);

  // ============ 工具函数 ============
  const getStage = () => (stageIsARef.current ? canvasARef.current : canvasBRef.current);
  const getBuffer = () => (stageIsARef.current ? canvasBRef.current : canvasARef.current);

  const computePixelSize = (baseW: number, baseH: number, pixelScale: number) => {
    const dpr = window.devicePixelRatio || 1;
    let w = Math.round(baseW * pixelScale * dpr);
    let h = Math.round(baseH * pixelScale * dpr);
    const maxSide = Math.max(w, h);
    if (maxSide > CANVAS_MAX_SIDE) {
      const k = CANVAS_MAX_SIDE / maxSide;
      w = Math.round(w * k);
      h = Math.round(h * k);
    }
    if (w * h > CANVAS_MAX_AREA) {
      const k = Math.sqrt(CANVAS_MAX_AREA / (w * h));
      w = Math.round(w * k);
      h = Math.round(h * k);
    }
    return { w, h };
  };

  /** 把源图光栅化到指定 Canvas（pixelScale = 光栅化分辨率倍率） */
  const rasterizeTo = useCallback((canvas: HTMLCanvasElement, pixelScale: number) => {
    const srcImg = sourceImgRef.current;
    if (!srcImg) return false;
    const { w: baseW, h: baseH } = baseSizeRef.current;
    const { w: pw, h: ph } = computePixelSize(baseW, baseH, pixelScale);
    canvas.width = pw;
    canvas.height = ph;
    canvas.style.width = baseW + 'px';
    canvas.style.height = baseH + 'px';
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, pw, ph);
    try {
      ctx.drawImage(srcImg, 0, 0, pw, ph);
    } catch {
      return false;
    }
    return true;
  }, []);

  /** 应用 transform（只改 style，不重光栅化） */
  const applyTransform = useCallback(() => {
    const stage = isVector ? vectorImgRef.current : getStage();
    if (!stage) return;
    const s = scaleRef.current;
    const p = posRef.current;
    stage.style.transform = `translate(calc(-50% + ${p.x}px), calc(-50% + ${p.y}px)) scale(${s})`;
    setDisplayScale(s);
  }, [isVector]);

  const cancelSettle = useCallback(() => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  /** 固化：把当前 scale 光栅化到 buffer，淡入后交换角色 */
  const settle = useCallback(() => {
    if (isVector) return;
    const stage = getStage();
    const buffer = getBuffer();
    if (!stage || !buffer) return;

    const s = scaleRef.current;

    // 核心优化：如果当前缩放倍率 <= 已渲染的最高倍率，跳过重绘，直接复用高清缓存
    if (s <= maxRasterizedScaleRef.current + 0.01) {
      return;
    }

    const p = posRef.current;

    // 光栅化 buffer 到当前 scale
    const ok = rasterizeTo(buffer, s);
    if (!ok) return;
    maxRasterizedScaleRef.current = s; // 记录新的最高倍率

    // buffer 位置与 stage 视觉对齐
    buffer.style.transform = `translate(calc(-50% + ${p.x}px), calc(-50% + ${p.y}px)) scale(${s})`;
    buffer.style.opacity = '0';
    buffer.style.display = 'block';
    buffer.style.transition = 'none';
    void buffer.offsetWidth; // 强制 reflow
    buffer.style.transition = `opacity ${FADE_MS}ms ease-out`;
    buffer.style.opacity = '1';

    // 淡入结束后交换角色
    if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);
    fadeTimerRef.current = window.setTimeout(() => {
      fadeTimerRef.current = null;
      stage.style.display = 'none';
      stage.style.opacity = '1';
      stage.style.transition = 'none';
      stageIsARef.current = !stageIsARef.current;
      const newStage = getStage();
      if (newStage) {
        newStage.style.display = 'block';
        newStage.style.opacity = '1';
        newStage.style.transition = 'none';
      }
    }, FADE_MS + 30);
  }, [isVector, rasterizeTo]);

  const scheduleSettle = useCallback(() => {
    cancelSettle();
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      settle();
    }, SETTLE_DELAY);
  }, [cancelSettle, settle]);

  const zoomBy = useCallback(
    (delta: number) => {
      cancelSettle();
      const next = Math.min(Math.max(scaleRef.current + delta, MIN_SCALE), MAX_SCALE);
      if (Math.abs(next - scaleRef.current) < 1e-4) return;
      scaleRef.current = next;
      applyTransform();
      scheduleSettle();
    },
    [applyTransform, cancelSettle, scheduleSettle],
  );

  const resetView = useCallback(() => {
    cancelSettle();
    scaleRef.current = 1;
    posRef.current = { x: 0, y: 0 };
    applyTransform();
    scheduleSettle();
  }, [applyTransform, cancelSettle, scheduleSettle]);

  // ============ 加载源图 ============
  useEffect(() => {
    setLoading(true);
    setError(null);
    initDoneRef.current = false;

    const img = new Image();
    // 跨域时开启 CORS（同源跳过）
    try {
      const u = new URL(src, window.location.href);
      if (u.origin !== window.location.origin) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      /* ignore */
    }

    img.onload = () => {
      sourceImgRef.current = img;
      const nw = img.naturalWidth || 800;
      const nh = img.naturalHeight || 600;
      let w = nw;
      let h = nh;
      if (Math.max(w, h) > INITIAL_MAX_SIDE) {
        const k = INITIAL_MAX_SIDE / Math.max(w, h);
        w = Math.round(w * k);
        h = Math.round(h * k);
      }
      baseSizeRef.current = { w, h };
      if (isVector) setVectorSize({ w, h });
      maxRasterizedScaleRef.current = 1;

      // 初始化 stage
      if (isVector) {
        const vectorImg = vectorImgRef.current;
        if (vectorImg) {
          vectorImg.style.width = `${w}px`;
          vectorImg.style.height = `${h}px`;
          vectorImg.style.transform = 'translate(-50%, -50%) scale(1)';
          vectorImg.style.display = 'block';
        }
      } else {
        const canvas = getStage();
        if (canvas) {
        const ok = rasterizeTo(canvas, 1);
        if (ok) {
          canvas.style.transform = 'translate(-50%, -50%) scale(1)';
          canvas.style.display = 'block';
          canvas.style.opacity = '1';
          canvas.style.transition = 'none';
        } else {
          setError('无法光栅化（可能跨域限制）');
        }
        }
      }

      scaleRef.current = 1;
      posRef.current = { x: 0, y: 0 };
      setDisplayScale(1);
      setLoading(false);
      initDoneRef.current = true;
    };

    img.onerror = () => {
      setError('图片加载失败');
      setLoading(false);
    };

    img.src = src;

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [isVector, src, rasterizeTo]);

  // ============ 键盘快捷键 ============
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === '+' || e.key === '=') zoomBy(0.2);
      else if (e.key === '-') zoomBy(-0.2);
      else if (e.key === '0') resetView();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, zoomBy, resetView]);

  // ============ 原生 wheel（passive:false） ============
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      if (!initDoneRef.current) return;
      e.preventDefault();
      
      // 判断是触控板还是鼠标滚轮
      // 鼠标滚轮的 deltaY 通常比较大（通常超过 50），触控板通常很小
      const isTrackpad = Math.abs(e.deltaY) < 50;
      
      // 动态调整步长：触控板非常小，鼠标适中
      const step = isTrackpad ? 0.04 : 0.12;
      const delta = e.deltaY > 0 ? -step : step;
      
      zoomBy(delta);
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // ============ 拖拽（window 级） ============
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastPointRef.current.x;
      const dy = e.clientY - lastPointRef.current.y;
      lastPointRef.current = { x: e.clientX, y: e.clientY };
      posRef.current = { x: posRef.current.x + dx, y: posRef.current.y + dy };
      applyTransform();
      // 拖拽不触发重光栅化（位置不影响清晰度）
    };
    const onUp = () => {
      if (draggingRef.current) {
        draggingRef.current = false;
        if (containerRef.current) containerRef.current.style.cursor = 'grab';
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [applyTransform]);

  // ============ 卸载清理 ============
  useEffect(() => {
    return () => {
      cancelSettle();
      if (fadeTimerRef.current !== null) clearTimeout(fadeTimerRef.current);
    };
  }, [cancelSettle]);

  // ============ 事件处理 ============
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if (loading || error) return;
    draggingRef.current = true;
    lastPointRef.current = { x: e.clientX, y: e.clientY };
    if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
  };

  /** 点击"下载"：先弹命名对话框 */
  const handleDownloadClick = () => {
    if (!downloadUrl) return;
    setShowNameDialog(true);
  };

  /** 命名对话框确认：真正执行下载 */
  const handleDownloadConfirm = async (finalName: string) => {
    if (!downloadUrl) return;
    setShowNameDialog(false);
    setDownloading(true);
    try {
      // 若无后缀，用原名后缀
      const fallback = downloadFilename || deriveFilename(downloadUrl);
      const extMatch = fallback.match(/\.[^.]+$/);
      const filename = finalName.includes('.') || !extMatch
        ? finalName
        : finalName + extMatch[0];
      await downloadFile(downloadUrl, filename);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '下载失败');
    } finally {
      setDownloading(false);
    }
  };

  // ============ 渲染 ============
  return (
    <div className="fixed inset-0 z-[100] bg-black/90 flex flex-col">
      {/* 顶部：百分比 + 关闭 */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <div className="text-sm text-[#f2f2f2]/60">{Math.round(displayScale * 100)}%</div>
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* SVG 直接由浏览器矢量渲染；位图继续用 Canvas 高清重绘 */}
      <div
        ref={containerRef}
        className="flex-1 overflow-hidden relative select-none"
        style={{ cursor: 'grab', contain: 'strict' }}
        onMouseDown={handleMouseDown}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-white/60 text-sm pointer-events-none">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载中…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-red-400 text-sm pointer-events-none">
            {error}
          </div>
        )}
        {isVector && (
          <img
            ref={vectorImgRef}
            src={src}
            alt={alt || 'SVG'}
            draggable={false}
            style={{ position: 'absolute', left: '50%', top: '50%', width: vectorSize.w, height: vectorSize.h, transform: 'translate(-50%, -50%)', transformOrigin: 'center center', pointerEvents: 'none', display: 'none', maxWidth: 'none' }}
          />
        )}
        {!isVector && <canvas
          ref={canvasARef}
          aria-label={alt}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            transformOrigin: 'center center',
            pointerEvents: 'none',
            display: 'none',
            willChange: 'transform',
          }}
        />}
        {!isVector && <canvas
          ref={canvasBRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            transformOrigin: 'center center',
            pointerEvents: 'none',
            display: 'none',
            willChange: 'transform',
          }}
        />}
      </div>

      {/* 底部：缩放 + 重置 + 下载 */}
      <div className="flex items-center justify-center gap-2 px-6 py-4 border-t border-white/10">
        <button
          onClick={() => zoomBy(-0.25)}
          className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
          title="缩小 (-)"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={() => zoomBy(0.25)}
          className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
          title="放大 (+)"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={resetView}
          className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
          title="重置 (0)"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        {downloadUrl && (
          <button
            onClick={handleDownloadClick}
            disabled={downloading}
            className="h-10 px-4 rounded-full bg-[#f9cf00] text-black font-medium hover:bg-[#ffdb33] flex items-center gap-2 text-sm transition-colors disabled:opacity-50"
          >
            {downloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> 下载中
              </>
            ) : (
              <>
                <Download className="w-4 h-4" /> 下载
              </>
            )}
          </button>
        )}
      </div>

      {/* 命名对话框 */}
      <SaveNameDialog
        open={showNameDialog}
        defaultName={downloadFilename || (downloadUrl ? deriveFilename(downloadUrl) : 'download')}
        title="下载文件"
        confirmText="下载"
        onConfirm={handleDownloadConfirm}
        onCancel={() => setShowNameDialog(false)}
      />
    </div>
  );
}
