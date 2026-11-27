'use client';

import { useState, useRef, forwardRef, useImperativeHandle } from 'react';

export interface CropperRef {
  getCrop: () => { x: number, y: number, w: number, h: number };
}

interface Props {
  onCancel?: () => void;
  onConfirm?: (cropInfo: { x: number; y: number; w: number; h: number }) => void;
}

export const ImageCropperOverlay = forwardRef<CropperRef, Props>((props, ref) => {
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 1, h: 1 });
  const containerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ type: string | null, startX: number, startY: number, startCrop: any }>({ type: null, startX: 0, startY: 0, startCrop: null });

  useImperativeHandle(ref, () => ({
    getCrop: () => crop
  }));

  const handlePointerDown = (e: React.PointerEvent, type: string) => {
    e.preventDefault();
    e.stopPropagation();
    dragState.current = { type, startX: e.clientX, startY: e.clientY, startCrop: { ...crop } };
    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp);
  };

  const handlePointerMove = (e: PointerEvent) => {
    const { type, startX, startY, startCrop } = dragState.current;
    if (!type || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const dx = (e.clientX - startX) / rect.width;
    const dy = (e.clientY - startY) / rect.height;

    let { x, y, w, h } = startCrop;

    if (type.includes('w')) { x += dx; w -= dx; }
    if (type.includes('e')) { w += dx; }
    if (type.includes('n')) { y += dy; h -= dy; }
    if (type.includes('s')) { h += dy; }

    const minSize = 0.05;
    if (w < minSize) { if (type.includes('w')) x = startCrop.x + startCrop.w - minSize; w = minSize; }
    if (h < minSize) { if (type.includes('n')) y = startCrop.y + startCrop.h - minSize; h = minSize; }

    if (x < 0) { w += x; x = 0; }
    if (y < 0) { h += y; y = 0; }
    if (x + w > 1) { w = 1 - x; }
    if (y + h > 1) { h = 1 - y; }

    setCrop({ x, y, w, h });
  };

  const handlePointerUp = () => {
    dragState.current.type = null;
    document.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('pointerup', handlePointerUp);
  };

  // 使用绝对安全的内联样式写死白色边框
  const handles = [
    // 四角：L 形白边
    { type: 'nw', style: { left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, borderTop: '3px solid white', borderLeft: '3px solid white', width: '16px', height: '16px', transform: 'translate(-2px, -2px)' } },
    { type: 'ne', style: { left: `${(crop.x + crop.w) * 100}%`, top: `${crop.y * 100}%`, borderTop: '3px solid white', borderRight: '3px solid white', width: '16px', height: '16px', transform: 'translate(-14px, -2px)' } },
    { type: 'sw', style: { left: `${crop.x * 100}%`, top: `${(crop.y + crop.h) * 100}%`, borderBottom: '3px solid white', borderLeft: '3px solid white', width: '16px', height: '16px', transform: 'translate(-2px, -14px)' } },
    { type: 'se', style: { left: `${(crop.x + crop.w) * 100}%`, top: `${(crop.y + crop.h) * 100}%`, borderBottom: '3px solid white', borderRight: '3px solid white', width: '16px', height: '16px', transform: 'translate(-14px, -14px)' } },
    
    // 四边：完整的矩形白框 + 黑色底
    { type: 'n', style: { left: `${(crop.x + crop.w / 2) * 100}%`, top: `${crop.y * 100}%`, border: '2px solid white', backgroundColor: '#000', width: '24px', height: '8px', transform: 'translate(-50%, -50%)' } },
    { type: 's', style: { left: `${(crop.x + crop.w / 2) * 100}%`, top: `${(crop.y + crop.h) * 100}%`, border: '2px solid white', backgroundColor: '#000', width: '24px', height: '8px', transform: 'translate(-50%, -50%)' } },
    { type: 'w', style: { left: `${crop.x * 100}%`, top: `${(crop.y + crop.h / 2) * 100}%`, border: '2px solid white', backgroundColor: '#000', width: '8px', height: '24px', transform: 'translate(-50%, -50%)' } },
    { type: 'e', style: { left: `${(crop.x + crop.w) * 100}%`, top: `${(crop.y + crop.h / 2) * 100}%`, border: '2px solid white', backgroundColor: '#000', width: '8px', height: '24px', transform: 'translate(-50%, -50%)' } },
  ];

  const cursors = {
    nw: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', se: 'nwse-resize',
    n: 'ns-resize', s: 'ns-resize', w: 'ew-resize', e: 'ew-resize'
  };

  return (
    <div 
      ref={containerRef} 
      className="absolute inset-0 z-30 pointer-events-auto"
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); }} 
      onPointerUp={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onMouseUp={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onDoubleClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
    >
      {/* 遮罩 */}
      <div className="absolute bg-black/60 pointer-events-none" style={{ left: 0, top: 0, right: 0, height: `${crop.y * 100}%` }} />
      <div className="absolute bg-black/60 pointer-events-none" style={{ left: 0, top: `${(crop.y + crop.h) * 100}%`, right: 0, bottom: 0 }} />
      <div className="absolute bg-black/60 pointer-events-none" style={{ left: 0, top: `${crop.y * 100}%`, width: `${crop.x * 100}%`, height: `${crop.h * 100}%` }} />
      <div className="absolute bg-black/60 pointer-events-none" style={{ left: `${(crop.x + crop.w) * 100}%`, top: `${crop.y * 100}%`, right: 0, height: `${crop.h * 100}%` }} />

      {/* 裁剪框辅助线 */}
      <div className="absolute border border-white/30 pointer-events-none" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }}>
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30">
          <div className="border-r border-b border-white/50"></div>
          <div className="border-r border-b border-white/50"></div>
          <div className="border-b border-white/50"></div>
          <div className="border-r border-b border-white/50"></div>
          <div className="border-r border-b border-white/50"></div>
          <div className="border-b border-white/50"></div>
          <div className="border-r border-white/50"></div>
          <div className="border-r border-white/50"></div>
        </div>
      </div>

      {/* 8个手柄 */}
      {handles.map((h) => (
        <div
          key={h.type}
          className="absolute z-40 pointer-events-auto"
          style={{ 
            ...h.style, 
            cursor: cursors[h.type as keyof typeof cursors] 
          }}
          onPointerDown={(e) => handlePointerDown(e, h.type)}
        />
      ))}
    </div>
  );
});
