'use client';

import { useCallback, useRef, useState } from 'react';
import { Columns2, Flame, MoveHorizontal, ZoomIn } from 'lucide-react';

export type CompareViewMode = 'split' | 'heatmap' | 'side';
export type CanvasBgMode = 'checker' | 'dark' | 'light';

interface SplitCompareViewportProps {
  leftUrl: string;
  rightUrl: string;
  heatmapUrl?: string;
  leftLabel: string;
  rightLabel: string;
  viewMode: CompareViewMode;
  onViewModeChange: (mode: CompareViewMode) => void;
  heatmapGain: number;
  onHeatmapGainChange: (gain: number) => void;
  loading?: boolean;
}

export function SplitCompareViewport({
  leftUrl,
  rightUrl,
  heatmapUrl,
  leftLabel,
  rightLabel,
  viewMode,
  onViewModeChange,
  heatmapGain,
  onHeatmapGainChange,
  loading = false,
}: SplitCompareViewportProps) {
  const [splitPos, setSplitPos] = useState(50);
  const [zoom, setZoom] = useState<1 | 2 | 4>(1);
  const [bgMode, setBgMode] = useState<CanvasBgMode>('checker');
  const draggingRef = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const updatePosFromClientX = useCallback((clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPos(Math.max(0, Math.min(100, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'split') return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePosFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || viewMode !== 'split') return;
    updatePosFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const bgClass =
    bgMode === 'light'
      ? 'bg-white'
      : bgMode === 'dark'
      ? 'bg-[#0b0d12]'
      : 'bg-[#12141b] bg-[radial-gradient(#ffffff1c_1px,transparent_1px)] [background-size:16px_16px]';

  return (
    <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.035] border border-white/10 overflow-hidden shadow-2xl">
      {/* 顶部控制栏 */}
      <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-black/25">
        {/* 视图模式切换 */}
        <div className="inline-flex rounded-xl bg-white/5 border border-white/10 p-1">
          {[
            { key: 'split' as const, label: '分屏擦除', icon: MoveHorizontal },
            { key: 'heatmap' as const, label: '误差热力图', icon: Flame },
            { key: 'side' as const, label: '并排对比', icon: Columns2 },
          ].map((m) => {
            const Icon = m.icon;
            const active = viewMode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => onViewModeChange(m.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#f9cf00]/20 text-[#f9cf00] border border-[#f9cf00]/40'
                    : 'text-white/70 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* 右侧：缩放 / 灵敏度 / 背景 */}
        <div className="flex flex-wrap items-center gap-3">
          {viewMode === 'heatmap' && (
            <div className="flex items-center gap-2 text-xs text-white/70 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1">
              <span>误差放大</span>
              <input
                type="range"
                min={1}
                max={6}
                step={0.5}
                value={heatmapGain}
                onChange={(e) => onHeatmapGainChange(Number(e.target.value))}
                className="w-20 accent-[#f9cf00]"
              />
              <span className="font-mono text-[#f9cf00] w-7">{heatmapGain}x</span>
            </div>
          )}

          <div className="inline-flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-xs">
            <ZoomIn className="w-3.5 h-3.5 text-white/45 ml-1.5 mr-0.5" />
            {([1, 2, 4] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`px-2 py-1 rounded-md font-mono transition-colors ${
                  zoom === z ? 'bg-[#f9cf00] text-black font-bold' : 'text-white/70 hover:text-white'
                }`}
              >
                {z}x
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[11px]">
            {(
              [
                { k: 'checker', l: '格纹' },
                { k: 'dark', l: '深色' },
                { k: 'light', l: '纯白' },
              ] as const
            ).map((b) => (
              <button
                key={b.k}
                type="button"
                onClick={() => setBgMode(b.k)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  bgMode === b.k ? 'bg-white/20 text-white font-medium' : 'text-white/55 hover:text-white'
                }`}
              >
                {b.l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 主画布区域 */}
      <div className={`relative min-h-[380px] sm:min-h-[440px] flex items-center justify-center p-4 overflow-auto ${bgClass}`}>
        {loading && (
          <div className="absolute inset-0 z-30 bg-black/55 backdrop-blur-sm flex items-center justify-center">
            <div className="px-4 py-2.5 rounded-xl bg-[#15171e] border border-white/15 text-xs text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#f9cf00] animate-ping" />
              正在光栅化并计算像素级 PSNR / SSIM / 热力图...
            </div>
          </div>
        )}

        {viewMode === 'split' && (
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative w-full max-w-[520px] aspect-square rounded-2xl overflow-hidden border border-white/15 select-none cursor-ew-resize shadow-2xl"
          >
            {/* 底层：右侧目标 */}
            <img
              src={rightUrl}
              alt={rightLabel}
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            />

            {/* 顶层：左侧参考（clip-path 裁切） */}
            <div
              className="absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
            >
              <img
                src={leftUrl}
                alt={leftLabel}
                draggable={false}
                className="w-full h-full object-contain transition-transform duration-150"
                style={{ transform: `scale(${zoom})` }}
              />
            </div>

            {/* 分割线与手柄 */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#f9cf00] shadow-[0_0_12px_rgba(249,207,0,0.85)] pointer-events-none"
              style={{ left: `${splitPos}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#f9cf00] text-black flex items-center justify-center shadow-lg">
                <MoveHorizontal className="w-4 h-4" />
              </div>
            </div>

            {/* 左右角标 */}
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] text-white font-medium pointer-events-none">
              {leftLabel}
            </div>
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/75 border border-[#f9cf00]/40 text-[11px] text-[#f9cf00] font-medium pointer-events-none">
              {rightLabel}
            </div>
          </div>
        )}

        {viewMode === 'heatmap' && (
          <div className="flex flex-col items-center gap-4 w-full max-w-[540px]">
            <div className="relative w-full aspect-square rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-[#0e1424]">
              {heatmapUrl ? (
                <img
                  src={heatmapUrl}
                  alt="像素误差热力图"
                  className="w-full h-full object-contain transition-transform duration-150"
                  style={{ transform: `scale(${zoom})` }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-white/50">
                  暂无热力图数据
                </div>
              )}
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] text-white font-medium">
                逐像素 RGB 误差热力图（灵敏度 {heatmapGain}x）
              </div>
            </div>
            {/* 色带图例 */}
            <div className="w-full flex items-center gap-3 text-[11px] text-white/65">
              <span>0 零误差</span>
              <div
                className="flex-1 h-2.5 rounded-full border border-white/15"
                style={{
                  background:
                    'linear-gradient(90deg, rgb(14,28,68) 0%, rgb(14,173,223) 25%, rgb(48,228,118) 50%, rgb(252,210,22) 75%, rgb(252,42,48) 100%)',
                }}
              />
              <span>高失真区</span>
            </div>
          </div>
        )}

        {viewMode === 'side' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-4xl">
            <div className="relative aspect-square rounded-2xl overflow-hidden border border-white/15 shadow-xl">
              <img
                src={leftUrl}
                alt={leftLabel}
                className="w-full h-full object-contain transition-transform duration-150"
                style={{ transform: `scale(${zoom})` }}
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] text-white font-medium">
                {leftLabel}
              </div>
            </div>
            <div className="relative aspect-square rounded-2xl overflow-hidden border border-[#f9cf00]/30 shadow-xl">
              <img
                src={rightUrl}
                alt={rightLabel}
                className="w-full h-full object-contain transition-transform duration-150"
                style={{ transform: `scale(${zoom})` }}
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/75 border border-[#f9cf00]/40 text-[11px] text-[#f9cf00] font-medium">
                {rightLabel}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
