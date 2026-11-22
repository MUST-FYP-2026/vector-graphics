'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';

export type Transform = {
  tx: number;
  ty: number;
  scaleX: number;
  scaleY: number;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
};

export type CropRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/** 图像调整参数（6 项） */
export type AdjustParams = {
  /** 亮度 0~200，100 = 原值 */
  brightness: number;
  /** 对比度 0~200，100 = 原值 */
  contrast: number;
  /** 饱和度 0~200，100 = 原值 */
  saturate: number;
  /** 色温 -100~+100，0 = 原值；正数偏暖，负数偏冷 */
  temperature: number;
  /** 清晰度 0~100，0 = 不增强 */
  clarity: number;
  /** 锐度 0~100，0 = 不增强 */
  sharpness: number;
};

export const DEFAULT_ADJUST: AdjustParams = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  temperature: 0,
  clarity: 0,
  sharpness: 0,
};

export const INIT_TRANSFORM: Transform = {
  tx: 0,
  ty: 0,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  flipH: false,
  flipV: false,
};

export const DEFAULT_CANVAS_W = 800;
export const DEFAULT_CANVAS_H = 600;

type CropHandle =
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'tl'
  | 'tr'
  | 'bl'
  | 'br'
  | null;

const MIN_CROP = 20;

interface Props {
  svgContent: string;
  transform: Transform;
  crop: CropRect | null;
  cropMode: boolean;
  canvasW: number;
  canvasH: number;
  showOriginal: boolean;
  adjust: AdjustParams;
  onTransformChange: (t: Transform) => void;
  onCropChange: (c: CropRect | null) => void;
  onCommit: () => void;
}

/**
 * 生成 SVG filter 的 React 元素。
 * 只有调整参数偏离默认值时才启用，避免不必要的性能开销。
 */
function AdjustFilter({ adjust }: { adjust: AdjustParams }) {
  const b = adjust.brightness / 100;
  const c = adjust.contrast / 100;
  const s = adjust.saturate / 100;
  const t = adjust.temperature / 100;

  // 亮度和对比度合并成一条 linear 曲线
  const slope = b * c;
  const intercept = (1 - c) / 2;

  // 色温：偏暖时 R 增强、B 减弱；偏冷时反过来
  const rW = 1 + t * 0.3;
  const bW = 1 - t * 0.3;

  // 清晰度 + 锐度合并成一个卷积核
  const sharpAmt = (adjust.clarity + adjust.sharpness) / 100;
  const k = sharpAmt * 0.8;

  return (
    <filter id="editor-adjust" colorInterpolationFilters="sRGB">
      <feComponentTransfer>
        <feFuncR type="linear" slope={slope} intercept={intercept} />
        <feFuncG type="linear" slope={slope} intercept={intercept} />
        <feFuncB type="linear" slope={slope} intercept={intercept} />
      </feComponentTransfer>

      <feColorMatrix type="saturate" values={s.toString()} />

      <feColorMatrix
        type="matrix"
        values={`${rW} 0 0 0 0
                 0 1 0 0 0
                 0 0 ${bW} 0 0
                 0 0 0 1 0`}
      />

      {sharpAmt > 0.01 && (
        <feConvolveMatrix
          order="3"
          kernelMatrix={`0 ${-k} 0 ${-k} ${1 + 4 * k} ${-k} 0 ${-k} 0`}
          preserveAlpha="true"
        />
      )}
    </filter>
  );
}

/**
 * 判断调整参数是否为默认值（无需应用 filter）。
 */
export function isAdjustDefault(a: AdjustParams): boolean {
  return (
    a.brightness === 100 &&
    a.contrast === 100 &&
    a.saturate === 100 &&
    a.temperature === 0 &&
    a.clarity === 0 &&
    a.sharpness === 0
  );
}

/**
 * SVG 画布编辑器。支持拖拽平移、四边独立裁剪、旋转/缩放/翻转、图像调整。
 */
export function SvgCanvasEditor({
  svgContent,
  transform,
  crop,
  cropMode,
  canvasW,
  canvasH,
  showOriginal,
  adjust,
  onTransformChange,
  onCropChange,
  onCommit,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastEventRef = useRef<React.MouseEvent | null>(null);
  const [dragStart, setDragStart] = useState<{
    x: number;
    y: number;
    t: Transform;
  } | null>(null);
  const [activeHandle, setActiveHandle] = useState<CropHandle>(null);
  const [cropStart, setCropStart] = useState<{
    rect: CropRect;
    x: number;
    y: number;
  } | null>(null);

  const effectiveTransform = showOriginal ? INIT_TRANSFORM : transform;
  const effectiveAdjust: AdjustParams = showOriginal
    ? DEFAULT_ADJUST
    : adjust;

  const CENTER_X = canvasW / 2;
  const CENTER_Y = canvasH / 2;
  const HANDLE_R = 6;

  const applyFilter = !isAdjustDefault(effectiveAdjust);

  const dataUrl = useMemo(() => {
    if (!svgContent) return '';
    try {
      const encoded = btoa(unescape(encodeURIComponent(svgContent)));
      return `data:image/svg+xml;base64,${encoded}`;
    } catch {
      return '';
    }
  }, [svgContent]);

  const getPoint = useCallback(
    (e: React.MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const x = ((e.clientX - rect.left) / rect.width) * canvasW;
      const y = ((e.clientY - rect.top) / rect.height) * canvasH;
      return { x, y };
    },
    [canvasW, canvasH]
  );

  const hitHandle = useCallback(
    (px: number, py: number): CropHandle => {
      if (!crop) return null;
      const R = HANDLE_R * 1.8;
      const { x, y, w, h } = crop;
      const corners: [CropHandle, number, number][] = [
        ['tl', x, y],
        ['tr', x + w, y],
        ['bl', x, y + h],
        ['br', x + w, y + h],
        ['top', x + w / 2, y],
        ['bottom', x + w / 2, y + h],
        ['left', x, y + h / 2],
        ['right', x + w, y + h / 2],
      ];
      for (const [name, cx, cy] of corners) {
        if (Math.hypot(px - cx, py - cy) <= R) return name;
      }
      return null;
    },
    [crop, HANDLE_R]
  );

  const onMouseDown = (e: React.MouseEvent) => {
    if (!svgContent || showOriginal) return;
    const p = getPoint(e);

    if (cropMode && crop) {
      const hit = hitHandle(p.x, p.y);
      if (hit) {
        setActiveHandle(hit);
        setCropStart({ rect: { ...crop }, x: p.x, y: p.y });
      }
      return;
    }

    setDragStart({ x: p.x, y: p.y, t: transform });
  };

  const onMouseMove = (e: React.MouseEvent) => {
    lastEventRef.current = e;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const evt = lastEventRef.current;
      if (evt) processMouseMove(evt);
    });
  };

  const processMouseMove = (e: React.MouseEvent) => {
    if (cropStart && activeHandle) {
      const p = getPoint(e);
      const dx = p.x - cropStart.x;
      const dy = p.y - cropStart.y;
      const r = cropStart.rect;

      let nx = r.x;
      let ny = r.y;
      let nw = r.w;
      let nh = r.h;

      switch (activeHandle) {
        case 'top':
          ny = Math.max(0, r.y + dy);
          nh = Math.max(MIN_CROP, r.h - dy);
          break;
        case 'bottom':
          nh = Math.max(MIN_CROP, r.h + dy);
          break;
        case 'left':
          nx = Math.max(0, r.x + dx);
          nw = Math.max(MIN_CROP, r.w - dx);
          break;
        case 'right':
          nw = Math.max(MIN_CROP, r.w + dx);
          break;
        case 'tl':
          nx = Math.max(0, r.x + dx);
          ny = Math.max(0, r.y + dy);
          nw = Math.max(MIN_CROP, r.w - dx);
          nh = Math.max(MIN_CROP, r.h - dy);
          break;
        case 'tr':
          ny = Math.max(0, r.y + dy);
          nw = Math.max(MIN_CROP, r.w + dx);
          nh = Math.max(MIN_CROP, r.h - dy);
          break;
        case 'bl':
          nx = Math.max(0, r.x + dx);
          nw = Math.max(MIN_CROP, r.w - dx);
          nh = Math.max(MIN_CROP, r.h + dy);
          break;
        case 'br':
          nw = Math.max(MIN_CROP, r.w + dx);
          nh = Math.max(MIN_CROP, r.h + dy);
          break;
      }

      if (nx + nw > canvasW) nw = canvasW - nx;
      if (ny + nh > canvasH) nh = canvasH - ny;

      onCropChange({ x: nx, y: ny, w: nw, h: nh });
      return;
    }

    if (dragStart) {
      const p = getPoint(e);
      const dx = p.x - dragStart.x;
      const dy = p.y - dragStart.y;
      onTransformChange({
        ...dragStart.t,
        tx: dragStart.t.tx + dx,
        ty: dragStart.t.ty + dy,
      });
    }
  };

  const onMouseUp = () => {
    if (cropStart) {
      setCropStart(null);
      setActiveHandle(null);
      return;
    }
    if (dragStart) {
      setDragStart(null);
      onCommit();
    }
  };

  const sx = effectiveTransform.flipH
    ? -effectiveTransform.scaleX
    : effectiveTransform.scaleX;
  const sy = effectiveTransform.flipV
    ? -effectiveTransform.scaleY
    : effectiveTransform.scaleY;

  const transformStr = [
    `translate(${CENTER_X + effectiveTransform.tx} ${CENTER_Y + effectiveTransform.ty})`,
    `rotate(${effectiveTransform.rotate})`,
    `scale(${sx} ${sy})`,
    `translate(${-CENTER_X} ${-CENTER_Y})`,
  ].join(' ');

  const cursor = cropMode
    ? activeHandle
      ? 'cursor-grabbing'
      : 'cursor-crosshair'
    : showOriginal
    ? 'default'
    : dragStart
    ? 'cursor-grabbing'
    : 'cursor-grab';

  const handlePos: [string, number, number][] = crop
    ? [
        ['tl', crop.x, crop.y],
        ['tr', crop.x + crop.w, crop.y],
        ['bl', crop.x, crop.y + crop.h],
        ['br', crop.x + crop.w, crop.y + crop.h],
        ['top', crop.x + crop.w / 2, crop.y],
        ['bottom', crop.x + crop.w / 2, crop.y + crop.h],
        ['left', crop.x, crop.y + crop.h / 2],
        ['right', crop.x + crop.w, crop.y + crop.h / 2],
      ]
    : [];

  return (
    <div
      ref={containerRef}
      className={`relative w-full bg-[#0a0b0d] border border-white/10 rounded-xl overflow-hidden select-none ${cursor}`}
      style={{ aspectRatio: `${canvasW} / ${canvasH}` }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <svg
        viewBox={`0 0 ${canvasW} ${canvasH}`}
        className="w-full h-full block"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="editor-checker"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <rect width="24" height="24" fill="#141518" />
            <rect width="12" height="12" fill="#1d1f24" />
            <rect x="12" y="12" width="12" height="12" fill="#1d1f24" />
          </pattern>
          {crop && cropMode && (
            <clipPath id="editor-crop-clip">
              <rect x={crop.x} y={crop.y} width={crop.w} height={crop.h} />
            </clipPath>
          )}
          {applyFilter && <AdjustFilter adjust={effectiveAdjust} />}
        </defs>

        <rect width={canvasW} height={canvasH} fill="url(#editor-checker)" />

        <g clipPath={crop && cropMode ? 'url(#editor-crop-clip)' : undefined} filter={applyFilter ? 'url(#editor-adjust)' : undefined}>
          <g transform={transformStr}>
            {dataUrl && (
            <SvgContentImage
              href={dataUrl}
              width={canvasW}
              height={canvasH}
            />
            )}
          </g>
        </g>

        {cropMode && crop && (
          <>
            <path
              d={`M0,0 H${canvasW} V${canvasH} H0 Z M${crop.x},${crop.y} V${crop.y + crop.h} H${crop.x + crop.w} V${crop.y} Z`}
              fill="#000"
              fillOpacity="0.5"
              fillRule="evenodd"
              pointerEvents="none"
            />
            <rect
              x={crop.x}
              y={crop.y}
              width={crop.w}
              height={crop.h}
              fill="none"
              stroke="#f9cf00"
              strokeWidth="2"
              pointerEvents="none"
            />
            <line
              x1={crop.x + crop.w / 3}
              y1={crop.y}
              x2={crop.x + crop.w / 3}
              y2={crop.y + crop.h}
              stroke="#f9cf00"
              strokeOpacity="0.3"
              strokeWidth="1"
              pointerEvents="none"
            />
            <line
              x1={crop.x + (crop.w * 2) / 3}
              y1={crop.y}
              x2={crop.x + (crop.w * 2) / 3}
              y2={crop.y + crop.h}
              stroke="#f9cf00"
              strokeOpacity="0.3"
              strokeWidth="1"
              pointerEvents="none"
            />
            <line
              x1={crop.x}
              y1={crop.y + crop.h / 3}
              x2={crop.x + crop.w}
              y2={crop.y + crop.h / 3}
              stroke="#f9cf00"
              strokeOpacity="0.3"
              strokeWidth="1"
              pointerEvents="none"
            />
            <line
              x1={crop.x}
              y1={crop.y + (crop.h * 2) / 3}
              x2={crop.x + crop.w}
              y2={crop.y + (crop.h * 2) / 3}
              stroke="#f9cf00"
              strokeOpacity="0.3"
              strokeWidth="1"
              pointerEvents="none"
            />
            {handlePos.map(([name, cx, cy]) => (
              <circle
                key={name}
                cx={cx}
                cy={cy}
                r={HANDLE_R}
                fill="#f9cf00"
                stroke="#000"
                strokeWidth={HANDLE_R / 4}
              />
            ))}
          </>
        )}

        {showOriginal && (
          <text
            x={canvasW / 2}
            y={20}
            textAnchor="middle"
            fill="#f9cf00"
            fontSize="14"
            fontWeight="600"
          >
            原图预览
          </text>
        )}
      </svg>
    </div>
  );
}

/**
 * SVG 内容图片，用 React.memo 包裹。
 * 只有 href 变化时才重渲染，避免 transform 变化时重复渲染大 SVG。
 */
const SvgContentImage = React.memo(function SvgContentImage({
  href,
  width,
  height,
}: {
  href: string;
  width: number;
  height: number;
}) {
  if (!href) return null;
  return (
    <image
      href={href}
      x={0}
      y={0}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMid meet"
    />
  );
});