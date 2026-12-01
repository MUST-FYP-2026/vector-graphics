'use client';

/**
 * 曲线编辑画布。
 *
 * - 显示控制点（锚点 + 控制柄）
 * - 拖动控制点改曲线
 * - 支持撤销 / 重做（历史记录每条 path 的 d 变化）
 * - 响应 hiddenIds，隐藏指定元素
 */

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { LayerItem } from './layer-panel';
import {
  parsePath,
  serializePath,
  extractEditPoints,
  updateEditPoint,
  type EditPoint,
  type PathCommand,
} from '@/lib/svg-path-parser';

const EDITABLE_TAGS = [
  'path',
  'rect',
  'circle',
  'ellipse',
  'polygon',
  'polyline',
  'line',
  'text',
] as const;

const HIGHLIGHT_COLOR = '#f9cf00';
const MAX_POINTS_FOR_EDIT = 5000;
const POINT_SCREEN_RADIUS = 4;
const MAX_HISTORY = 50;

export type PathEditCanvasHandle = {
  undo: () => void;
  redo: () => void;
  getCurrentSvg: () => string | null;
  /** 删除当前选中的元素 */
  deleteSelected: () => void;
  /** 按 id 删除指定元素（不依赖 selectedId） */
  deleteById: (id: string) => void;
};

interface Props {
  svgContent: string;
  selectedId: string | null;
  hiddenIds: Set<string>;
  onLayersChange: (layers: LayerItem[]) => void;
  onSelect: (id: string | null) => void;
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
}

/** 历史记录项：某条 path 的 d 从 prevD 变为 nextD */
type HistoryEntry =
  | { kind: 'd'; elementIdx: number; prevD: string | null; nextD: string | null }
  | { kind: 'delete'; elementIdx: number };

function makeLabel(el: Element, index: number): { label: string; hint?: string } {
  const tag = el.tagName.toLowerCase();

/** 根据当前 elementsRef 重新生成图层列表（跳过已删除的 null） */
function rebuildLayersFromElements(elements: (Element | null)[]): LayerItem[] {
  const layers: LayerItem[] = [];
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (!el) continue;
    const tag = el.tagName.toLowerCase();
    const { label, hint } = makeLabel(el, i);
    layers.push({ id: `layer-${i}`, tag, label, hint });
  }
  return layers;
}
  const n = index + 1;

  if (tag === 'path') {
    const d = el.getAttribute('d') || '';
    const short = d.length > 40 ? d.slice(0, 40) + '…' : d;
    return { label: `path #${n}`, hint: short };
  }
  if (tag === 'text') {
    const txt = (el.textContent || '').trim();
    const short = txt.length > 20 ? txt.slice(0, 20) + '…' : txt || '(空文本)';
    return { label: `text #${n}`, hint: short };
  }
  if (tag === 'rect') {
    const w = el.getAttribute('width') || '?';
    const h = el.getAttribute('height') || '?';
    return { label: `rect #${n}`, hint: `${w} × ${h}` };
  }
  if (tag === 'circle') {
    const r = el.getAttribute('r') || '?';
    return { label: `circle #${n}`, hint: `r=${r}` };
  }
  if (tag === 'ellipse') {
    const rx = el.getAttribute('rx') || '?';
    const ry = el.getAttribute('ry') || '?';
    return { label: `ellipse #${n}`, hint: `rx=${rx}, ry=${ry}` };
  }
  if (tag === 'line') {
    return { label: `line #${n}` };
  }
  if (tag === 'polygon' || tag === 'polyline') {
    const pts = el.getAttribute('points') || '';
    const count = Math.floor(pts.trim().split(/[\s,]+/).length / 2);
    return { label: `${tag} #${n}`, hint: `${count} 个点` };
  }
  return { label: `${tag} #${n}` };
}

export const PathEditCanvas = forwardRef<PathEditCanvasHandle, Props>(
  function PathEditCanvas(
    { svgContent, selectedId, hiddenIds, onLayersChange, onSelect, onHistoryChange },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const elementsRef = useRef<(Element | null)[]>([]);
    const originalStylesRef = useRef<Map<Element, { stroke: string | null; strokeWidth: string | null }>>(new Map());
    const highlightedRef = useRef<Element | null>(null);
    const editPointsRef = useRef<EditPoint[]>([]);
    const selectedPointIdRef = useRef<string | null>(null);
  const dragStateRef = useRef<{
    pointId: string;
    cmds: PathCommand[];
    pathEl: Element;
    overlayPointEl: Element;
    startPointX: number;
    startPointY: number;
    startMouseX: number;
    startMouseY: number;
    curX: number;
    curY: number;
    targetX: number;
    targetY: number;
    rafId?: number;
  } | null>(null);
    const justDraggedRef = useRef(false);
    const [overlayVersion, setOverlayVersion] = useState(0);
    /** 被"删除"的元素下标（逻辑上删除，实际是 display:none） */
    const deletedIdsRef = useRef<Set<number>>(new Set());
    /** 追踪最新 selectedId，供 useImperativeHandle 里的闭包使用 */
    const selectedIdRef = useRef<string | null>(null);
    selectedIdRef.current = selectedId;
    /** 删除状态版本号（触发图层列表重建） */
    const [deletedVersion, setDeletedVersion] = useState(0);

    // 历史记录
    const historyRef = useRef<HistoryEntry[]>([]);
    const histIdxRef = useRef(-1);
    const dragPrevDRef = useRef<string | null>(null);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);

    // 稳定回调
    const onLayersChangeRef = useRef(onLayersChange);
    onLayersChangeRef.current = onLayersChange;
    const onSelectRef = useRef(onSelect);
    onSelectRef.current = onSelect;
    const onHistoryChangeRef = useRef(onHistoryChange);
    onHistoryChangeRef.current = onHistoryChange;

    // 通知父组件 canUndo/canRedo 变化
    useEffect(() => {
      onHistoryChangeRef.current?.(canUndo, canRedo);
    }, [canUndo, canRedo]);

    // 暴露 undo/redo
    useImperativeHandle(ref, () => ({
      undo: () => {
        if (histIdxRef.current < 0) return;
        const entry = historyRef.current[histIdxRef.current];
        histIdxRef.current--;
        if (entry.kind === 'd') {
          const el = elementsRef.current[entry.elementIdx];
          if (el) {
            if (entry.prevD === null) el.removeAttribute('d');
            else el.setAttribute('d', entry.prevD);
          }
        } else if (entry.kind === 'delete') {
          deletedIdsRef.current.delete(entry.elementIdx);
          setDeletedVersion((v) => v + 1);
        }
        setCanUndo(histIdxRef.current >= 0);
        setCanRedo(histIdxRef.current + 1 < historyRef.current.length);
        setOverlayVersion((v) => v + 1);
      },
      redo: () => {
        if (histIdxRef.current + 1 >= historyRef.current.length) return;
        histIdxRef.current++;
        const entry = historyRef.current[histIdxRef.current];
        if (entry.kind === 'd') {
          const el = elementsRef.current[entry.elementIdx];
          if (el) {
            if (entry.nextD === null) el.removeAttribute('d');
            else el.setAttribute('d', entry.nextD);
          }
        } else if (entry.kind === 'delete') {
          deletedIdsRef.current.add(entry.elementIdx);
          setDeletedVersion((v) => v + 1);
        }
        setCanUndo(histIdxRef.current >= 0);
        setCanRedo(histIdxRef.current + 1 < historyRef.current.length);
        setOverlayVersion((v) => v + 1);
      },
      getCurrentSvg: () => {
        const container = containerRef.current;
        if (!container) return null;
        const svg = container.querySelector('svg');
        if (!svg) return null;
        // 克隆一份，避免污染原 DOM
        const clone = svg.cloneNode(true) as SVGElement;
        // 删除 overlay（控制点）
        const ov = clone.querySelector('#edit-points-overlay');
        if (ov) ov.remove();
        // 移除所有隐藏元素（display:none）
        const all = clone.querySelectorAll('[style*="display: none"]');
        all.forEach((el) => el.remove());
        // 移除属性（不影响渲染，只是清理）
        clone.removeAttribute('style');
        return clone.outerHTML;
      },
      deleteSelected: () => {
        const m = selectedIdRef.current?.match(/^layer-(\d+)$/);
        if (!m) return;
        const elementIdx = parseInt(m[1], 10);
        if (deletedIdsRef.current.has(elementIdx)) return;
        deletedIdsRef.current.add(elementIdx);
        setDeletedVersion((v) => v + 1);
        // 记录历史
        historyRef.current = historyRef.current.slice(0, histIdxRef.current + 1);
        historyRef.current.push({ kind: 'delete', elementIdx });
        if (historyRef.current.length > MAX_HISTORY) {
          historyRef.current = historyRef.current.slice(-MAX_HISTORY);
        }
        histIdxRef.current = historyRef.current.length - 1;
        setCanUndo(true);
        setCanRedo(false);
        // 清空选中
        onSelectRef.current(null);
      },
      deleteById: (id: string) => {
        const m = id.match(/^layer-(\d+)$/);
        if (!m) return;
        const elementIdx = parseInt(m[1], 10);
        if (deletedIdsRef.current.has(elementIdx)) return;
        deletedIdsRef.current.add(elementIdx);
        setDeletedVersion((v) => v + 1);
        // 记录历史
        historyRef.current = historyRef.current.slice(0, histIdxRef.current + 1);
        historyRef.current.push({ kind: 'delete', elementIdx });
        if (historyRef.current.length > MAX_HISTORY) {
          historyRef.current = historyRef.current.slice(-MAX_HISTORY);
        }
        histIdxRef.current = historyRef.current.length - 1;
        setCanUndo(true);
        setCanRedo(false);
        // 如果删的是当前选中，清空选中
        const sel = selectedIdRef.current?.match(/^layer-(\d+)$/);
        if (sel && parseInt(sel[1], 10) === elementIdx) {
          onSelectRef.current(null);
        }
      },
    }), []);

    // ============ 注入 SVG + 遍历元素 ============
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      container.innerHTML = svgContent;

      const svg = container.querySelector('svg');
      if (!svg) {
        elementsRef.current = [];
        onLayersChangeRef.current([]);
        return;
      }

      const vb = svg.getAttribute('viewBox');
      if (vb) {
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      } else {
        const wAttr = svg.getAttribute('width') || '';
        const hAttr = svg.getAttribute('height') || '';
        const w = parseFloat(wAttr);
        const h = parseFloat(hAttr);
        const isValidPx = Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0
                          && !wAttr.includes('%') && !hAttr.includes('%');
        if (isValidPx) {
          svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
          svg.removeAttribute('width');
          svg.removeAttribute('height');
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        } else {
          svg.setAttribute('width', '100%');
          svg.setAttribute('height', '100%');
        }
      }
      svg.style.display = 'block';
      svg.style.maxWidth = '100%';
      svg.style.maxHeight = '100%';

      const selector = EDITABLE_TAGS.join(',');
      const elems = Array.from(svg.querySelectorAll(selector)) as (Element | null)[];
      elementsRef.current = elems;

      // 清空历史 + 重置删除状态
      historyRef.current = [];
      histIdxRef.current = -1;
      setCanUndo(false);
      setCanRedo(false);
      deletedIdsRef.current = new Set();

      const handleClick = (e: MouseEvent) => {
        if (justDraggedRef.current) {
          justDraggedRef.current = false;
          return;
        }
        const target = e.target as Element | null;
        if (!target) return;
        if (target.getAttribute('data-edit-point')) return;
        const hit = target.closest(selector);
        if (hit) {
          e.stopPropagation();
          const idx = elems.indexOf(hit);
          if (idx >= 0) {
            onSelectRef.current(`layer-${idx}`);
            return;
          }
        }
        onSelectRef.current(null);
      };
      container.addEventListener('click', handleClick);

      return () => {
        container.removeEventListener('click', handleClick);
        highlightedRef.current = null;
        originalStylesRef.current.clear();
        editPointsRef.current = [];
        selectedPointIdRef.current = null;
      };
    }, [svgContent]);
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      container.innerHTML = svgContent;

      const svg = container.querySelector('svg');
      if (!svg) {
        elementsRef.current = [];
        onLayersChangeRef.current([]);
        return;
      }

      const vb = svg.getAttribute('viewBox');
      if (vb) {
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      } else {
        const wAttr = svg.getAttribute('width') || '';
        const hAttr = svg.getAttribute('height') || '';
        const w = parseFloat(wAttr);
        const h = parseFloat(hAttr);
        const isValidPx = Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0
                          && !wAttr.includes('%') && !hAttr.includes('%');
        if (isValidPx) {
          svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
          svg.removeAttribute('width');
          svg.removeAttribute('height');
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        } else {
          svg.setAttribute('width', '100%');
          svg.setAttribute('height', '100%');
        }
      }
      svg.style.display = 'block';
      svg.style.maxWidth = '100%';
      svg.style.maxHeight = '100%';

      const selector = EDITABLE_TAGS.join(',');
      const elems = Array.from(svg.querySelectorAll(selector)) as (Element | null)[];
      elementsRef.current = elems;

      // 清空历史 + 重置删除状态
      historyRef.current = [];
      histIdxRef.current = -1;
      setCanUndo(false);
      setCanRedo(false);
      deletedIdsRef.current = new Set();

      const handleClick = (e: MouseEvent) => {
        if (justDraggedRef.current) {
          justDraggedRef.current = false;
          return;
        }
        const target = e.target as Element | null;
        if (!target) return;
        if (target.getAttribute('data-edit-point')) return;
        const hit = target.closest(selector);
        if (hit) {
          e.stopPropagation();
          const idx = elems.indexOf(hit);
          if (idx >= 0) {
            onSelectRef.current(`layer-${idx}`);
            return;
          }
        }
        onSelectRef.current(null);
      };
      container.addEventListener('click', handleClick);

      return () => {
        container.removeEventListener('click', handleClick);
        highlightedRef.current = null;
        originalStylesRef.current.clear();
        editPointsRef.current = [];
        selectedPointIdRef.current = null;
      };
    }, [svgContent]);
    // ============ 发布图层列表（跳过已删除）============
    useEffect(() => {
      const elems = elementsRef.current;
      const layers: LayerItem[] = [];
      for (let i = 0; i < elems.length; i++) {
        const el = elems[i];
        if (!el) continue;
        if (deletedIdsRef.current.has(i)) continue;
        const tag = el.tagName.toLowerCase();
        const { label, hint } = makeLabel(el, i);
        layers.push({ id: `layer-${i}`, tag, label, hint });
      }
      onLayersChangeRef.current(layers);
    }, [svgContent, deletedVersion]);

    // ============ 应用隐藏 / 删除状态 ============
    useEffect(() => {
      const elems = elementsRef.current;
      for (let i = 0; i < elems.length; i++) {
        const el = elems[i];
        if (!el) continue;
        const id = `layer-${i}`;
        const hidden = hiddenIds.has(id) || deletedIdsRef.current.has(i);
        (el as HTMLElement).style.display = hidden ? 'none' : '';
      }
    }, [svgContent, hiddenIds, deletedVersion]);

    // ============ 高亮选中元素 ============
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const prev = highlightedRef.current;
      if (prev) {
        const orig = originalStylesRef.current.get(prev);
        if (orig) {
          if (orig.stroke === null) prev.removeAttribute('stroke');
          else prev.setAttribute('stroke', orig.stroke);
          if (orig.strokeWidth === null) prev.removeAttribute('stroke-width');
          else prev.setAttribute('stroke-width', orig.strokeWidth);
        }
        highlightedRef.current = null;
      }

      if (!selectedId) return;
      const m = selectedId.match(/^layer-(\d+)$/);
      if (!m) return;
      const idx = parseInt(m[1], 10);
      const el = elementsRef.current[idx];
      if (!el) return;

      if (!originalStylesRef.current.has(el)) {
        originalStylesRef.current.set(el, {
          stroke: el.getAttribute('stroke'),
          strokeWidth: el.getAttribute('stroke-width'),
        });
      }
      el.setAttribute('stroke', HIGHLIGHT_COLOR);
      el.setAttribute('stroke-width', '2');
      highlightedRef.current = el;
    }, [selectedId]);

    // ============ 显示控制点（overlay）============
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      const svg = container.querySelector('svg');
      if (!svg) return;

      const oldOverlay = svg.querySelector('#edit-points-overlay');
      if (oldOverlay) oldOverlay.remove();

      editPointsRef.current = [];
      selectedPointIdRef.current = null;

      if (!selectedId) return;
      const m = selectedId.match(/^layer-(\d+)$/);
      if (!m) return;
      const idx = parseInt(m[1], 10);
      const el = elementsRef.current[idx];
      if (!el) return;

      if (elementsRef.current.length > MAX_POINTS_FOR_EDIT) return;
      if (el.tagName.toLowerCase() !== 'path') return;

      const d = el.getAttribute('d');
      if (!d) return;

      let cmds;
      try {
        cmds = parsePath(d);
      } catch {
        return;
      }

      const points = extractEditPoints(cmds);
      if (points.length === 0) return;
      editPointsRef.current = points;

      const rect = svg.getBoundingClientRect();
      const vbAttr = svg.getAttribute('viewBox');
      let scale = 1;
      if (vbAttr) {
        const parts = vbAttr.trim().split(/[\s,]+/).map(parseFloat);
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
          scale = Math.min(rect.width / parts[2], rect.height / parts[3]);
        }
      }
      const r = POINT_SCREEN_RADIUS / (scale || 1);

      const ns = 'http://www.w3.org/2000/svg';
      const overlay = document.createElementNS(ns, 'g');
      overlay.setAttribute('id', 'edit-points-overlay');
      overlay.setAttribute('pointer-events', 'none');

      const pathTransform = el.getAttribute('transform');
      if (pathTransform) {
        overlay.setAttribute('transform', pathTransform);
      }

      for (const p of points) {
        if (p.kind === 'control' && p.anchorId) {
          const anchor = points.find((q) => q.id === p.anchorId);
          if (anchor) {
            const line = document.createElementNS(ns, 'line');
            line.setAttribute('x1', String(anchor.x));
            line.setAttribute('y1', String(anchor.y));
            line.setAttribute('x2', String(p.x));
            line.setAttribute('y2', String(p.y));
            line.setAttribute('stroke', 'rgba(249,207,0,0.6)');
            line.setAttribute('stroke-width', String(r / 3));
            line.setAttribute('stroke-dasharray', r + ' ' + (r / 2));
            overlay.appendChild(line);
          }
        }
      }

      for (const p of points) {
        if (p.kind === 'control') {
          const c = document.createElementNS(ns, 'circle');
          c.setAttribute('cx', String(p.x));
          c.setAttribute('cy', String(p.y));
          c.setAttribute('r', String(r));
          c.setAttribute('fill', '#f9cf00');
          c.setAttribute('stroke', '#000');
          c.setAttribute('stroke-width', String(r / 3));
          c.setAttribute('data-edit-point', p.id);
          c.setAttribute('pointer-events', 'auto');
          c.style.cursor = 'grab';
          overlay.appendChild(c);
        } else {
          const rectEl = document.createElementNS(ns, 'rect');
          rectEl.setAttribute('x', String(p.x - r));
          rectEl.setAttribute('y', String(p.y - r));
          rectEl.setAttribute('width', String(r * 2));
          rectEl.setAttribute('height', String(r * 2));
          rectEl.setAttribute('fill', '#ffffff');
          rectEl.setAttribute('stroke', '#f9cf00');
          rectEl.setAttribute('stroke-width', String(r / 3));
          rectEl.setAttribute('data-edit-point', p.id);
          rectEl.setAttribute('pointer-events', 'auto');
          rectEl.style.cursor = 'grab';
          overlay.appendChild(rectEl);
        }
      }

      svg.appendChild(overlay);
    }, [selectedId, overlayVersion]);

    // ============ 拖动控制点 ============
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      const svg = container.querySelector('svg') as SVGSVGElement | null;
      if (!svg) return;

      const screenToPathLocal = (clientX: number, clientY: number, pathEl: Element) => {
        const pt = svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const ctm = (pathEl as SVGGraphicsElement).getScreenCTM();
        if (!ctm) return { x: 0, y: 0 };
        const p = pt.matrixTransform(ctm.inverse());
        return { x: p.x, y: p.y };
      };

      const handlePointerDown = (e: PointerEvent) => {
        const target = e.target as Element | null;
        if (!target) return;
        const pointId = target.getAttribute('data-edit-point');
        if (!pointId) return;

        e.stopPropagation();
        e.preventDefault();

        const m = selectedId?.match(/^layer-(\d+)$/);
        if (!m) return;
        const pathEl = elementsRef.current[parseInt(m[1], 10)];
        if (!pathEl) return;
        const d = pathEl.getAttribute('d');
        if (!d) return;
        let cmds: PathCommand[];
        try {
          cmds = parsePath(d);
        } catch {
          return;
        }

        let startX = 0, startY = 0;
        const tag = target.tagName.toLowerCase();
        if (tag === 'circle') {
          startX = parseFloat(target.getAttribute('cx') || '0');
          startY = parseFloat(target.getAttribute('cy') || '0');
        } else if (tag === 'rect') {
          const w = parseFloat(target.getAttribute('width') || '0');
          const h = parseFloat(target.getAttribute('height') || '0');
          startX = parseFloat(target.getAttribute('x') || '0') + w / 2;
          startY = parseFloat(target.getAttribute('y') || '0') + h / 2;
        }

        // 记录鼠标按下的原始 SVG 坐标
        const svg = (pathEl as SVGGraphicsElement).ownerSVGElement;
        const pt = svg?.createSVGPoint();
        let mouseX = 0, mouseY = 0;
        if (pt && svg) {
          pt.x = e.clientX;
          pt.y = e.clientY;
          const ctm = (pathEl as SVGGraphicsElement).getScreenCTM();
          if (ctm) {
            const p = pt.matrixTransform(ctm.inverse());
            mouseX = p.x;
            mouseY = p.y;
          }
        }

        dragPrevDRef.current = d;
        dragStateRef.current = {
          pointId,
          cmds,
          pathEl,
          overlayPointEl: target,
          startPointX: startX,
          startPointY: startY,
          startMouseX: mouseX,
          startMouseY: mouseY,
          curX: startX,
          curY: startY,
          targetX: startX,
          targetY: startY,
        };
        (target as HTMLElement).style.cursor = 'grabbing';
      };

      const handlePointerMove = (e: PointerEvent) => {
        const drag = dragStateRef.current;
        if (!drag) return;

        const svg = (drag.pathEl as SVGGraphicsElement).ownerSVGElement;
        const pt = svg?.createSVGPoint();
        if (pt && svg) {
          pt.x = e.clientX;
          pt.y = e.clientY;
          const ctm = (drag.pathEl as SVGGraphicsElement).getScreenCTM();
          if (ctm) {
            const p = pt.matrixTransform(ctm.inverse());
            // 算出鼠标在 SVG 坐标系下的位移
            const dx = p.x - drag.startMouseX;
            const dy = p.y - drag.startMouseY;
            
            // 👇 这里设为 0.1 的极度平滑系数，鼠标动 10px，点只动 1px
            const sensitivity = e.shiftKey ? 0.02 : 0.1;
            
            drag.targetX = drag.startPointX + dx * sensitivity;
            drag.targetY = drag.startPointY + dy * sensitivity;
          }
        }

        if (drag.rafId) return; // 已经在循环中就不重复触发
        
        const loop = () => {
          const d = dragStateRef.current;
          if (!d) return;

          // 平滑插值追赶（每次追赶目标距离的 20%）
          const ease = 0.2;
          d.curX += (d.targetX - d.curX) * ease;
          d.curY += (d.targetY - d.curY) * ease;

          let newCmds: PathCommand[];
          try {
            newCmds = updateEditPoint(d.cmds, d.pointId, d.curX, d.curY);
          } catch {
            return;
          }
          d.pathEl.setAttribute('d', serializePath(newCmds));
          d.cmds = newCmds;

          const el = d.overlayPointEl;
          const tag = el.tagName.toLowerCase();

          if (tag === 'circle') {
            el.setAttribute('cx', String(d.curX));
            el.setAttribute('cy', String(d.curY));
          } else if (tag === 'rect') {
            const w = parseFloat(el.getAttribute('width') || '0');
            const h = parseFloat(el.getAttribute('height') || '0');
            el.setAttribute('x', String(d.curX - w / 2));
            el.setAttribute('y', String(d.curY - h / 2));
          }

          // 如果还没到达目标，继续下一帧
          if (Math.abs(d.targetX - d.curX) > 0.1 || Math.abs(d.targetY - d.curY) > 0.1) {
            d.rafId = requestAnimationFrame(loop);
          } else {
            d.rafId = undefined;
          }
        };

        drag.rafId = requestAnimationFrame(loop);
      };

      const handlePointerUp = () => {
        const drag = dragStateRef.current;
        if (!drag) return;

        (drag.overlayPointEl as HTMLElement).style.cursor = 'grab';
        dragStateRef.current = null;
        justDraggedRef.current = true;

        const prevD = dragPrevDRef.current;
        const nextD = drag.pathEl.getAttribute('d');
        dragPrevDRef.current = null;

        if (prevD !== null && nextD !== null && prevD !== nextD) {
          const m = selectedId?.match(/^layer-(\d+)$/);
          if (m) {
            const elementIdx = parseInt(m[1], 10);
            historyRef.current = historyRef.current.slice(0, histIdxRef.current + 1);
            historyRef.current.push({ kind: 'd', elementIdx, prevD, nextD });
            if (historyRef.current.length > MAX_HISTORY) {
              historyRef.current = historyRef.current.slice(-MAX_HISTORY);
            }
            histIdxRef.current = historyRef.current.length - 1;
            setCanUndo(true);
            setCanRedo(false);
          }
        }

        setOverlayVersion((v) => v + 1);
      };

      container.addEventListener('pointerdown', handlePointerDown, true);
      document.addEventListener('pointermove', handlePointerMove);
      document.addEventListener('pointerup', handlePointerUp);

      return () => {
        container.removeEventListener('pointerdown', handlePointerDown, true);
        document.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('pointerup', handlePointerUp);
      };
    }, [svgContent, selectedId]);

    return (
      <div className="glass-card p-4 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-white/80">曲线编辑</h3>
          <p className="text-xs text-white/40">
            白色方块 = 锚点 · 黄色圆点 = 控制柄 · 拖动调整曲线
          </p>
        </div>
        <div
          ref={containerRef}
          className="flex-1 min-h-[500px] rounded-xl bg-black/20 border border-white/10 overflow-hidden"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        />
      </div>
    );
  }
);
