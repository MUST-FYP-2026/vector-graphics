'use client';

/**
 * SVG 绘制画布。
 * 工具：select / pencil / circle / ellipse / rect / line / polygon / text
 * 选择模式下支持：移动、拖 8 个手柄拉伸（圆→椭圆自动转换）
 */

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { findShape } from '@/lib/shape-templates';

export const CANVAS_W = 800;
export const CANVAS_H = 600;

export type DrawTool =
  | 'select'
  | 'circle'
  | 'rect'
  | 'line'
  | 'polygon'
  | 'bezier'
  | 'shape'
  | 'pencil'
  | 'text';

export type AlignType =
  | 'left'
  | 'center-h'
  | 'right'
  | 'top'
  | 'center-v'
  | 'bottom'
  | 'dist-h'
  | 'dist-v';

export type NewShape = {
  tag: 'circle' | 'ellipse' | 'rect' | 'line' | 'polygon' | 'path' | 'text';
  x: number;
  y: number;
  r?: number;
  rx?: number;
  ry?: number;
  w?: number;
  h?: number;
  x2?: number;
  y2?: number;
  points?: string;
  d?: string;
  sides?: number;
  shapeKey?: string;
  text?: string;
};

type BPoint = { x: number; y: number };
type BezierData = {
  anchors: BPoint[];
  controls: BPoint[][];
};

function parseBezier(d: string): BezierData | null {
  if (!d) return null;
  const head = d.match(/^\s*M\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)([\s\S]*)$/);
  if (!head) return null;
  const anchors: BPoint[] = [{ x: parseFloat(head[1]), y: parseFloat(head[2]) }];
  const controls: BPoint[][] = [];
  const rest = head[3] || '';
  const cRe = /C\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)[,\s]+([\d.eE+-]+)[,\s]+([\d.eE+-]+)[,\s]+([\d.eE+-]+)[,\s]+([\d.eE+-]+)/g;
  let cm;
  while ((cm = cRe.exec(rest)) !== null) {
    controls.push([
      { x: parseFloat(cm[1]), y: parseFloat(cm[2]) },
      { x: parseFloat(cm[3]), y: parseFloat(cm[4]) },
    ]);
    anchors.push({ x: parseFloat(cm[5]), y: parseFloat(cm[6]) });
  }
  if (controls.length === 0) return null;
  return { anchors, controls };
}

function buildBezierD(b: BezierData): string {
  let d = `M ${b.anchors[0].x.toFixed(2)} ${b.anchors[0].y.toFixed(2)}`;
  for (let i = 0; i < b.controls.length; i++) {
    const c1 = b.controls[i][0];
    const c2 = b.controls[i][1];
    const p = b.anchors[i + 1];
    d += ` C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }
  return d;
}

function splitBezierAt(b: BezierData, segIdx: number, t: number): BezierData {
  const p0 = b.anchors[segIdx];
  const c1 = b.controls[segIdx][0];
  const c2 = b.controls[segIdx][1];
  const p3 = b.anchors[segIdx + 1];
  const lerp = (a: BPoint, c: BPoint): BPoint => ({
    x: a.x + (c.x - a.x) * t,
    y: a.y + (c.y - a.y) * t,
  });
  const q0 = lerp(p0, c1);
  const q1 = lerp(c1, c2);
  const q2 = lerp(c2, p3);
  const r0 = lerp(q0, q1);
  const r1 = lerp(q1, q2);
  const s = lerp(r0, r1);
  const newAnchors = b.anchors.slice();
  newAnchors.splice(segIdx + 1, 0, s);
  const newControls = b.controls.map((c) => [c[0], c[1]]);
  newControls[segIdx] = [q0, r0];
  newControls.splice(segIdx + 1, 0, [r1, q2]);
  return { anchors: newAnchors, controls: newControls };
}

function closestTOnSegment(b: BezierData, segIdx: number, px: number, py: number): number {
  const p0 = b.anchors[segIdx];
  const c1 = b.controls[segIdx][0];
  const c2 = b.controls[segIdx][1];
  const p3 = b.anchors[segIdx + 1];
  let bestT = 0.5, bestD = Infinity;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const mt = 1 - t;
    const x = mt*mt*mt*p0.x + 3*mt*mt*t*c1.x + 3*mt*t*t*c2.x + t*t*t*p3.x;
    const y = mt*mt*mt*p0.y + 3*mt*mt*t*c1.y + 3*mt*t*t*c2.y + t*t*t*p3.y;
    const d = (x - px) ** 2 + (y - py) ** 2;
    if (d < bestD) { bestD = d; bestT = t; }
  }
  return bestT;
}

export type DrawCanvasHandle = {
  getSvg: () => string | null;
  /** 载入 SVG 内容并替换画布 */
  loadSvg: (content: string) => void;
  clear: () => void;
  deleteSelected: () => void;
  /** 按索引选中 */
  selectById: (id: number) => void;
  /** 按索引删除 */
  deleteById: (id: number) => void;
  /** 按索引切换显隐 */
  setVisibleById: (id: number, visible: boolean) => void;
  /** 读取选中元素的样式 */
  getSelectedStyle: () => {
    tag: string;
    fill: string;
    stroke: string;
    strokeWidth: number;
    fillOpacity: number;
    strokeOpacity: number;
    strokeDasharray: string;
    text?: string;
    fontSize?: number;
    fontWeight?: string;
    fontFamily?: string;
    fontStyle?: string;
    letterSpacing?: number;
    stackIndex?: number;
    stackTotal?: number;
  } | null;
  /** 获取当前选中的图形数量 */
  getSelectedCount: () => number;
  /** 对齐或等距分布选中的图形 */
  alignSelected: (type: AlignType) => void;
  /** 修改选中文字元素的属性 */
  setSelectedTextProps: (props: {
    text?: string;
    fontSize?: number;
    fontWeight?: string;
    fontFamily?: string;
    fontStyle?: string;
    letterSpacing?: number;
  }) => void;
  /** 改填充色 */
  setSelectedFill: (color: string) => void;
  /** 改描边色 */
  setSelectedStroke: (color: string) => void;
  /** 改线宽 */
  setSelectedStrokeWidth: (w: number) => void;
  /** 改填充透明度 0-1 */
  setSelectedFillOpacity: (o: number) => void;
  /** 改描边透明度 0-1 */
  setSelectedStrokeOpacity: (o: number) => void;
  /** 改线型（实线/虚线） */
  setSelectedDash: (dashed: boolean) => void;
  /** 复制选中元素到剪贴板 */
  copySelected: () => void;
  /** 粘贴剪贴板内容到当前图层（偏移 20,20） */
  pasteClipboard: () => void;
  /** 获取所有图层 */
  getLayers: () => { id: number; name: string; count: number; visible: boolean; current: boolean }[];
  /** 新建空图层并设为当前 */
  addLayer: () => void;
  /** 重命名图层 */
  renameLayer: (id: number, name: string) => void;
  /** 删除图层 */
  deleteLayer: (id: number) => void;
  /** 设为当前图层 */
  setCurrentLayer: (id: number) => void;
  /** 图层上移 */
  moveLayerUp: (id: number) => void;
  /** 图层下移 */
  moveLayerDown: (id: number) => void;
  /** 切换图层显隐 */
  setLayerVisible: (id: number, visible: boolean) => void;
  /** 选中元素上移一层 */
  raiseSelected: () => void;
  /** 选中元素下移一层 */
  lowerSelected: () => void;
  /** 选中元素置于顶层 */
  bringToFront: () => void;
  /** 选中元素置于底层 */
  sendToBack: () => void;
};

interface Props {
  initialSvg: string;
  tool: DrawTool;
  shapeKey?: string;
  onShapeAdded: (shape: NewShape) => void;
  onShapeModified?: () => void;
  /** DOM 变化后推送元素列表 */
  onLayersChange?: (layers: { id: number; tag: string; label: string; visible: boolean }[]) => void;
  /** 选中状态变化时通知（父组件刷新属性面板） */
  onSelectionChange?: () => void;
  onCanvasClick?: () => void;
}

const PREVIEW_ID = 'draw-preview';
const OVERLAY_ID = 'draw-transform-overlay';

const DEFAULT_STYLE = {
  fill: 'none',
  stroke: '#333333',
  strokeWidth: 3,
  textFill: '#333333',
  fontSize: 24,
};

function polygonPoints(cx: number, cy: number, r: number, n: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    pts.push(
      (cx + r * Math.cos(angle)).toFixed(2) + ',' +
      (cy + r * Math.sin(angle)).toFixed(2)
    );
  }
  return pts.join(' ');
}

function applyDefaultStyle(el: SVGElement) {
  el.setAttribute('fill', DEFAULT_STYLE.fill);
  el.setAttribute('stroke', DEFAULT_STYLE.stroke);
  el.setAttribute('stroke-width', String(DEFAULT_STYLE.strokeWidth));
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  el.setAttribute('vector-effect', 'non-scaling-stroke');
  el.setAttribute('pointer-events', 'all');
}

/**
 * 取单位形状的"锚点" = 形状定义的第一个几何点。
 * 【2026-10-12】用户按下的点 = 这个锚点，拖拽时锚点固定。
 * 这样保证锚点落在形状的**实际顶点/线端**上（不是 bbox 空角落）。
 */
function getUnitShapeAnchor(unit: { tag: string; attrs: Record<string, string> }): { x: number; y: number } {
  const { tag, attrs } = unit;
  if (tag === 'polygon' || tag === 'polyline') {
    const nums = (attrs.points || '').trim().split(/[\s,]+/).map(Number).filter((n) => !isNaN(n));
    if (nums.length >= 2) return { x: nums[0], y: nums[1] };
  }
  if (tag === 'path') {
    const m = (attrs.d || '').match(/^\s*M\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)/i);
    if (m) return { x: parseFloat(m[1]), y: parseFloat(m[2]) };
  }
  if (tag === 'rect') {
    return { x: parseFloat(attrs.x || '0'), y: parseFloat(attrs.y || '0') };
  }
  if (tag === 'line') {
    return { x: parseFloat(attrs.x1 || '0'), y: parseFloat(attrs.y1 || '0') };
  }
  return { x: 0, y: 0 };
}

export const DrawCanvas = forwardRef<DrawCanvasHandle, Props>(
  function DrawCanvas({ initialSvg, tool, onShapeAdded, onShapeModified, onLayersChange, onSelectionChange, onCanvasClick, shapeKey}, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    /** 当前缩放倍率（滚轮控制） */
    const zoomRef = useRef(1);
    const dragStartRef = useRef<{ x: number; y: number } | null>(null);
    const longPressTimerRef = useRef<number | null>(null);
    const longPressStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
    const isDrawingRef = useRef(false);
    const pencilPointsRef = useRef<{ x: number; y: number }[]>([]);
    const selectedElRef = useRef<SVGGraphicsElement | null>(null);
    /** 多选元素集合（Shift 点选或框选） */
    const selectedElsRef = useRef<SVGGraphicsElement[]>([]);
    /** 剪贴板：选中元素的 outerHTML 快照 */
    const clipboardRef = useRef<string | null>(null);
    /** drawOverlay 的 ref，供 dblclick 等外部调用 */
    const drawOverlayRef = useRef<((el: SVGGraphicsElement | null) => void) | null>(null);

    const toolRef = useRef<DrawTool>(tool);
    const shapeKeyRef = useRef(shapeKey);
    shapeKeyRef.current = shapeKey;
    toolRef.current = tool;

    // 2026-10-15 新增：切换到非 select 工具时，取消当前选中并移除 overlay
    useEffect(() => {
      if (tool === 'select') return;
      if (!selectedElRef.current && selectedElsRef.current.length === 0) return;
      selectedElRef.current = null;
      selectedElsRef.current = [];
      const c0 = containerRef.current;
      const svgEl = c0 ? (c0.querySelector('svg') as SVGSVGElement | null) : null;
      if (svgEl) {
        const ov = svgEl.querySelector('#' + OVERLAY_ID);
        if (ov) ov.remove();
      }
      onSelectionChangeRef.current?.();
    }, [tool]);
    const onShapeAddedRef = useRef(onShapeAdded);
    onShapeAddedRef.current = onShapeAdded;
    const onShapeModifiedRef = useRef(onShapeModified);
    onShapeModifiedRef.current = onShapeModified;
    const onCanvasClickRef = useRef(onCanvasClick);
    onCanvasClickRef.current = onCanvasClick;
    const onLayersChangeRef = useRef(onLayersChange);
    onLayersChangeRef.current = onLayersChange;
    const onSelectionChangeRef = useRef(onSelectionChange);
    onSelectionChangeRef.current = onSelectionChange;

    /** 当前图层 id */
    const currentLayerIdRef = useRef(1);
    /** 图层 id 计数器 */
    const layerIdCounterRef = useRef(2);


    const getSvg = () => {
      const c = containerRef.current;
      if (!c) return null;
      return c.querySelector('svg') as SVGSVGElement | null;
    };

    /** 推送当前 SVG 子元素列表给父组件 */
    /** 取所有图层内的元素（扁平化），兼容无图层的旧数据 */
    const getAllShapes = (): SVGGraphicsElement[] => {
      const svg = getSvg();
      if (!svg) return [];
      const result: SVGGraphicsElement[] = [];
      Array.from(svg.children).forEach((child) => {
        if (child.tagName.toLowerCase() === 'g' && child.getAttribute('data-layer-id')) {
          Array.from(child.children).forEach((el) => {
            result.push(el as SVGGraphicsElement);
          });
        } else if (
          child.id !== PREVIEW_ID &&
          child.id !== OVERLAY_ID &&
          child.id !== 'editor-canvas-bg' &&
          child.id !== 'editor-grid-rect' &&
          child.tagName.toLowerCase() !== 'defs'
        ) {
          result.push(child as SVGGraphicsElement);
        }
      });
      return result;
    };

    /** 计算任意图形在 SVG 画布世界坐标系下的包围盒 */
    const getElementWorldBox = (el: SVGGraphicsElement) => {
      try {
        const L = el.getBBox();
        const tr = el.getAttribute('transform') || '';
        const tM = tr.match(/translate\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
        const sM = tr.match(/scale\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
        const tx = tM ? parseFloat(tM[1]) : 0;
        const ty = tM ? parseFloat(tM[2]) : 0;
        const sx = sM ? parseFloat(sM[1]) : 1;
        const sy = sM ? parseFloat(sM[2]) : 1;
        const rawW = L.width * sx;
        const rawH = L.height * sy;
        const rawX = tx + L.x * sx;
        const rawY = ty + L.y * sy;
        return {
          x: rawW < 0 ? rawX + rawW : rawX,
          y: rawH < 0 ? rawY + rawH : rawY,
          w: Math.abs(rawW),
          h: Math.abs(rawH),
        };
      } catch {
        return { x: 0, y: 0, w: 0, h: 0 };
      }
    };

    /** 将任意图形沿世界坐标平移 (dx, dy) */
    const offsetElementWorld = (el: SVGGraphicsElement, dx: number, dy: number) => {
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
      const tag = el.tagName.toLowerCase();
      if (el.getAttribute('data-bezier') === '1' && tag === 'path') {
        const ob = parseBezier(el.getAttribute('d') || '');
        if (ob) {
          const nb: BezierData = {
            anchors: ob.anchors.map((a) => ({ x: a.x + dx, y: a.y + dy })),
            controls: ob.controls.map((arr) => arr.map((c) => ({ x: c.x + dx, y: c.y + dy }))),
          };
          el.setAttribute('d', buildBezierD(nb));
          return;
        }
      }
      const curTr = el.getAttribute('transform') || '';
      const hasTransform = curTr.trim().length > 0;
      if ((tag === 'circle' || tag === 'ellipse') && !hasTransform) {
        el.setAttribute('cx', String(Math.round((parseFloat(el.getAttribute('cx') || '0') + dx) * 100) / 100));
        el.setAttribute('cy', String(Math.round((parseFloat(el.getAttribute('cy') || '0') + dy) * 100) / 100));
      } else if ((tag === 'rect' || tag === 'text') && !hasTransform) {
        el.setAttribute('x', String(Math.round((parseFloat(el.getAttribute('x') || '0') + dx) * 100) / 100));
        el.setAttribute('y', String(Math.round((parseFloat(el.getAttribute('y') || '0') + dy) * 100) / 100));
      } else if (tag === 'line' && !hasTransform) {
        el.setAttribute('x1', String(Math.round((parseFloat(el.getAttribute('x1') || '0') + dx) * 100) / 100));
        el.setAttribute('y1', String(Math.round((parseFloat(el.getAttribute('y1') || '0') + dy) * 100) / 100));
        el.setAttribute('x2', String(Math.round((parseFloat(el.getAttribute('x2') || '0') + dx) * 100) / 100));
        el.setAttribute('y2', String(Math.round((parseFloat(el.getAttribute('y2') || '0') + dy) * 100) / 100));
      } else {
        const tMatch = curTr.match(/translate\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
        const tx = Math.round(((tMatch ? parseFloat(tMatch[1]) : 0) + dx) * 100) / 100;
        const ty = Math.round(((tMatch ? parseFloat(tMatch[2]) : 0) + dy) * 100) / 100;
        if (tMatch) {
          el.setAttribute(
            'transform',
            curTr.replace(/translate\(\s*[\d.eE+-]+[,\s]+[\d.eE+-]+\s*\)/, `translate(${tx} ${ty})`)
          );
        } else {
          el.setAttribute('transform', (`translate(${tx} ${ty}) ` + curTr).trim());
        }
      }
    };

    const pushLayers = () => {
      const shapes = getAllShapes();
      const list = shapes.map((el, i) => {
        const tag = el.tagName.toLowerCase();
        let label = tag + ' #' + (i + 1);
        const visible = el.style.display !== 'none';
        return { id: i, tag, label, visible };
      });
      onLayersChangeRef.current?.(list);
    };

    const pushLayersRef = useRef(pushLayers);
    pushLayersRef.current = pushLayers;

    /** 确保至少有一个图层 */
    const ensureFirstLayer = () => {
      const svg = getSvg();
      if (!svg) return;
      const allLayers = Array.from(svg.children).filter(
        (el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id')
      );
      const maxId = allLayers.reduce((m, el) => {
        const v = parseInt(el.getAttribute('data-layer-id') || '0', 10);
        return v > m ? v : m;
      }, 0);
      if (maxId > 0) {
        layerIdCounterRef.current = maxId + 1;
        const curExists = allLayers.some(
          (el) => el.getAttribute('data-layer-id') === String(currentLayerIdRef.current)
        );
        if (!curExists) {
          currentLayerIdRef.current = parseInt(allLayers[0].getAttribute('data-layer-id') || '1', 10);
        }
      } else {
        const ns = 'http://www.w3.org/2000/svg';
        const g = document.createElementNS(ns, 'g');
        g.setAttribute('data-layer-id', '1');
        g.setAttribute('data-layer-name', '图层 1');
        svg.appendChild(g);
        layerIdCounterRef.current = 2;
        currentLayerIdRef.current = 1;
      }
    };

    /** 取当前图层 g */
    const getCurrentLayerG = (): SVGGElement | null => {
      const svg = getSvg();
      if (!svg) return null;
      const id = currentLayerIdRef.current;
      const g = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id') === String(id)) as SVGGElement | undefined;
      if (g) return g;
      const first = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id')) as SVGGElement | undefined;
      if (first) {
        currentLayerIdRef.current = parseInt(first.getAttribute('data-layer-id') || '1', 10);
        return first;
      }
      return null;
    };

    /** 列出所有图层 */
    const listLayers = () => {
      const svg = getSvg();
      if (!svg) return [];
      const gs = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id'));
      gs.reverse();
      return gs.map((g) => ({
        id: parseInt(g.getAttribute('data-layer-id') || '0', 10),
        name: g.getAttribute('data-layer-name') || '未命名',
        count: g.children.length,
        visible: (g as HTMLElement).style.display !== 'none',
        current: g.getAttribute('data-layer-id') === String(currentLayerIdRef.current),
      }));
    };

    const addLayerFn = () => {
      const svg = getSvg();
      if (!svg) return;
      const id = layerIdCounterRef.current++;
      const ns = 'http://www.w3.org/2000/svg';
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('data-layer-id', String(id));
      g.setAttribute('data-layer-name', '图层 ' + id);
      svg.appendChild(g);
      currentLayerIdRef.current = id;
      pushLayersRef.current();
      onShapeModifiedRef.current?.();
    };

    const renameLayerFn = (id: number, name: string) => {
      const svg = getSvg();
      if (!svg) return;
      const g = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id') === String(id));
      if (g) {
        g.setAttribute('data-layer-name', name);
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
      }
    };

    const deleteLayerFn = (id: number) => {
      const svg = getSvg();
      if (!svg) return;
      const g = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id') === String(id));
      if (g) {
        g.remove();
        const first = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id'));
        if (first) {
          currentLayerIdRef.current = parseInt(first.getAttribute('data-layer-id') || '1', 10);
        }
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
      }
    };

    const setCurrentLayerFn = (id: number) => {
      currentLayerIdRef.current = id;
      pushLayersRef.current();
    };

    const moveLayerUpFn = (id: number) => {
      const svg = getSvg();
      if (!svg) return;
      const g = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id') === String(id));
      if (!g) return;
      let nextG = g.nextElementSibling;
      while (nextG && (nextG.tagName.toLowerCase() !== 'g' || !nextG.getAttribute('data-layer-id'))) {
        nextG = nextG.nextElementSibling;
      }
      if (nextG) {
        svg.insertBefore(nextG, g);
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
      }
    };
    const moveLayerDownFn = (id: number) => {
      const svg = getSvg();
      if (!svg) return;
      const g = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id') === String(id));
      if (!g) return;
      let prevG = g.previousElementSibling;
      while (prevG && (prevG.tagName.toLowerCase() !== 'g' || !prevG.getAttribute('data-layer-id'))) {
        prevG = prevG.previousElementSibling;
      }
      if (prevG) {
        svg.insertBefore(g, prevG);
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
      }
    };

    const setLayerVisibleFn = (id: number, visible: boolean) => {
      const svg = getSvg();
      if (!svg) return;
      const g = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id') === String(id));
      if (g) {
        (g as SVGElement).style.display = visible ? '' : 'none';
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
      }
    };

    // 屏幕坐标 → SVG 用户坐标（W3C 标准做法）
    // 【2026-10-12 最终修复】弃用手写算法，改用 getScreenCTM().inverse()
    // 手写算法的问题：Math.min(rect.width/vbW, rect.height/vbH) 只能处理
    // "SVG 元素宽高比 = viewBox 宽高比" 的简单情况，宽高比不一致时 offset 算错。
    // getScreenCTM() 由浏览器维护，处理所有变换（viewBox、CSS、祖先 transform）。
    const screenToSvg = (clientX: number, clientY: number) => {
      const svg = getSvg();
      if (!svg) return null;
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = svg.getScreenCTM();
      if (!ctm) return null;
      const svgPt = pt.matrixTransform(ctm.inverse());
      return { x: svgPt.x, y: svgPt.y };
    };

    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      c.innerHTML = initialSvg;
      const svg = c.querySelector('svg');
      if (!svg) return;
      if (!svg.getAttribute('viewBox')) {
        svg.setAttribute('viewBox', '0 0 ' + CANVAS_W + ' ' + CANVAS_H);
      }
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.style.display = 'block';
      // 2026-10-12 1:1 显示 + fit 缩放
      // - viewBox 永不变 = "0 0 W H"（杜绝坐标漂移）
      // - 缩放通过改 width/height 属性实现
      {
        const dw0 = parseFloat(svg.getAttribute('data-canvas-w') || '') || CANVAS_W;
        const dh0 = parseFloat(svg.getAttribute('data-canvas-h') || '') || CANVAS_H;
        svg.setAttribute('viewBox', '0 0 ' + dw0 + ' ' + dh0);
        svg.setAttribute('data-canvas-w', String(dw0));
        svg.setAttribute('data-canvas-h', String(dh0));
        // 初始适配容器（不超过 1:1）
        // 1:1 显示（不 fit，画布多大就显示多大）
        zoomRef.current = 1;
        svg.setAttribute('width', String(dw0));
        svg.setAttribute('height', String(dh0));
      }
      // 【修复 2026-10-12 v4】改 inline-block，靠容器 text-align:center 居中
      svg.style.display = 'inline-block';
      svg.style.verticalAlign = 'top';
      svg.style.flexShrink = '0';
      svg.style.overflow = 'hidden';
      svg.style.margin = '0';

      // 白色画布底
      if (!svg.querySelector('#editor-canvas-bg')) {
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('id', 'editor-canvas-bg');
        bgRect.setAttribute('x', '0');
        bgRect.setAttribute('y', '0');
        bgRect.setAttribute('width', '100%');
        bgRect.setAttribute('height', '100%');
        bgRect.setAttribute('fill', '#ffffff');
        bgRect.setAttribute('pointer-events', 'none');
        svg.insertBefore(bgRect, svg.firstChild);
      }

      // 网格画进 SVG（与图形同坐标系，一起平移/缩放）
      if (!svg.querySelector('#editor-grid-pattern')) {
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const pat = document.createElementNS('http://www.w3.org/2000/svg', 'pattern');
        pat.setAttribute('id', 'editor-grid-pattern');
        pat.setAttribute('width', '20');
        pat.setAttribute('height', '20');
        pat.setAttribute('patternUnits', 'userSpaceOnUse');
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', 'M 20 0 L 0 0 0 20');
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', 'rgba(0,0,0,0.15)');
        p.setAttribute('stroke-width', '1');
        pat.appendChild(p);
        defs.appendChild(pat);
        svg.insertBefore(defs, svg.firstChild);

        // 网格只铺在画布范围内（画布尺寸从 svg 属性读取）
        const gridW = parseFloat(svg.getAttribute('data-canvas-w') || '') || CANVAS_W;
        const gridH = parseFloat(svg.getAttribute('data-canvas-h') || '') || CANVAS_H;
        const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bg.setAttribute('id', 'editor-grid-bg');
        bg.setAttribute('x', '0');
        bg.setAttribute('y', '0');
        bg.setAttribute('width', String(gridW));
        bg.setAttribute('height', String(gridH));
        bg.setAttribute('fill', 'url(#editor-grid-pattern)');
        bg.setAttribute('pointer-events', 'none');
        // 【修复】插到白色画布底之后（否则被遮挡）
        const canvasBg = svg.querySelector('#editor-canvas-bg');
        if (canvasBg && canvasBg.nextSibling) {
          svg.insertBefore(bg, canvasBg.nextSibling);
        } else if (canvasBg) {
          svg.appendChild(bg);
        } else {
          svg.appendChild(bg);
        }
      }
      ensureFirstLayer();
    }, [initialSvg]);

    // ============ 监听 SVG 子元素变化 → 推送图层 ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      let observer: MutationObserver | null = null;
      const setup = () => {
        const svg = getSvg();
        if (!svg) return;
        if (observer) observer.disconnect();
        observer = new MutationObserver(() => {
          pushLayersRef.current();
        });
        observer.observe(svg, { childList: true, attributes: true, attributeFilter: ['style'] });
        pushLayersRef.current();
      };
      // 注入 SVG 后 DOM 是同步的，但 React 渲染可能延迟，用 rAF 兜底
      const t = setTimeout(setup, 0);
      return () => {
        clearTimeout(t);
        if (observer) observer.disconnect();
      };
    }, [initialSvg]);

    useImperativeHandle(ref, () => ({
      getSvg: () => {
        const svg = getSvg();
        if (!svg) return null;
        const clone = svg.cloneNode(true) as SVGElement;
        const p = clone.querySelector('#' + PREVIEW_ID);
        if (p) p.remove();
        const ov = clone.querySelector('#' + OVERLAY_ID);
        if (ov) ov.remove();
        const mq = clone.querySelector('#draw-marquee-rect');
        if (mq) mq.remove();
        // 把 width/height 从 100% 改为 viewBox 实际尺寸
        const vb = clone.getAttribute('viewBox');
        if (vb) {
          const parts = vb.trim().split(/[\s,]+/).map(Number);
          if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            clone.setAttribute('width', String(parts[2]));
            clone.setAttribute('height', String(parts[3]));
          }
        }
        clone.removeAttribute('style');
        return clone.outerHTML;
      },
      loadSvg: (content: string) => {
        const c = containerRef.current;
        if (!c) return;
        c.innerHTML = content;
        const svg = getSvg();
        if (!svg) return;
        if (!svg.getAttribute('viewBox')) {
          svg.setAttribute('viewBox', '0 0 800 600');
        }
        {
          const dw0 = parseFloat(svg.getAttribute('data-canvas-w') || '') || CANVAS_W;
          const dh0 = parseFloat(svg.getAttribute('data-canvas-h') || '') || CANVAS_H;
          svg.setAttribute('viewBox', '0 0 ' + dw0 + ' ' + dh0);
          // 1:1 显示
          zoomRef.current = 1;
          svg.setAttribute('width', String(dw0));
          svg.setAttribute('height', String(dh0));
        }
        svg.style.display = 'inline-block';
        svg.style.verticalAlign = 'top';
        svg.style.flexShrink = '0';
        svg.style.overflow = 'hidden';
        svg.style.margin = '0';
        // 清空选中
        selectedElRef.current = null;
        selectedElsRef.current = [];
        // 重建图层列表
        pushLayersRef.current();
        onSelectionChangeRef.current?.();
      },
      clear: () => {
        const c = containerRef.current;
        if (c) c.innerHTML = '';
        selectedElRef.current = null;
        selectedElsRef.current = [];
      },
      deleteSelected: () => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current.slice()
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => {
          try {
            el.remove();
          } catch {
            /* ignore */
          }
        });
        selectedElRef.current = null;
        selectedElsRef.current = [];
        const svg = getSvg();
        if (svg) {
          const ov = svg.querySelector('#' + OVERLAY_ID);
          if (ov) ov.remove();
        }
        onShapeModifiedRef.current?.();
        onSelectionChangeRef.current?.();
      },
      selectById: (id: number) => {
        const svg = getSvg();
        if (!svg) return;
        const children = getAllShapes();
        const el = children[id] as SVGGraphicsElement | undefined;
        if (!el) return;
        selectedElRef.current = el;
        selectedElsRef.current = [el];
        drawOverlayRef.current?.(el);
        onSelectionChangeRef.current?.();
      },
      deleteById: (id: number) => {
        const svg = getSvg();
        if (!svg) return;
        const children = getAllShapes();
        const el = children[id];
        if (el) {
          el.remove();
          selectedElsRef.current = selectedElsRef.current.filter((item) => item !== el);
          if (selectedElRef.current === el) {
            selectedElRef.current = selectedElsRef.current[selectedElsRef.current.length - 1] || null;
          }
          drawOverlayRef.current?.(selectedElRef.current);
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
        }
      },
      setVisibleById: (id: number, visible: boolean) => {
        const svg = getSvg();
        if (!svg) return;
        const children = getAllShapes();
        const el = children[id];
        if (el) {
          el.style.display = visible ? '' : 'none';
          onShapeModifiedRef.current?.();
        }
      },
      getSelectedCount: () => {
        const valid = selectedElsRef.current.filter((e) => e && e.isConnected);
        if (valid.length > 0) return valid.length;
        return selectedElRef.current && selectedElRef.current.isConnected ? 1 : 0;
      },
      alignSelected: (type: AlignType) => {
        const svg = getSvg();
        if (!svg) return;
        let els = selectedElsRef.current.filter((e) => e && e.isConnected);
        if (els.length === 0 && selectedElRef.current && selectedElRef.current.isConnected) {
          els = [selectedElRef.current];
        }
        if (els.length === 0) return;

        const items = els.map((el) => ({ el, box: getElementWorldBox(el) }));

        // 若只选中 1 个元素，则相对于画布对齐
        if (items.length === 1) {
          const dw0 = parseFloat(svg.getAttribute('data-canvas-w') || '') || CANVAS_W;
          const dh0 = parseFloat(svg.getAttribute('data-canvas-h') || '') || CANVAS_H;
          const { el, box } = items[0];
          if (type === 'left') offsetElementWorld(el, 0 - box.x, 0);
          else if (type === 'center-h') offsetElementWorld(el, dw0 / 2 - (box.x + box.w / 2), 0);
          else if (type === 'right') offsetElementWorld(el, dw0 - (box.x + box.w), 0);
          else if (type === 'top') offsetElementWorld(el, 0, 0 - box.y);
          else if (type === 'center-v') offsetElementWorld(el, 0, dh0 / 2 - (box.y + box.h / 2));
          else if (type === 'bottom') offsetElementWorld(el, 0, dh0 - (box.y + box.h));
          else return;
          drawOverlayRef.current?.(selectedElRef.current);
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
          return;
        }

        // 2 个及以上元素：相对于多选联合包围盒对齐或等距分布
        const minX = Math.min(...items.map((i) => i.box.x));
        const maxX = Math.max(...items.map((i) => i.box.x + i.box.w));
        const minY = Math.min(...items.map((i) => i.box.y));
        const maxY = Math.max(...items.map((i) => i.box.y + i.box.h));
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;

        if (type === 'left') {
          items.forEach(({ el, box }) => offsetElementWorld(el, minX - box.x, 0));
        } else if (type === 'center-h') {
          items.forEach(({ el, box }) => offsetElementWorld(el, centerX - (box.x + box.w / 2), 0));
        } else if (type === 'right') {
          items.forEach(({ el, box }) => offsetElementWorld(el, maxX - (box.x + box.w), 0));
        } else if (type === 'top') {
          items.forEach(({ el, box }) => offsetElementWorld(el, 0, minY - box.y));
        } else if (type === 'center-v') {
          items.forEach(({ el, box }) => offsetElementWorld(el, 0, centerY - (box.y + box.h / 2)));
        } else if (type === 'bottom') {
          items.forEach(({ el, box }) => offsetElementWorld(el, 0, maxY - (box.y + box.h)));
        } else if (type === 'dist-h') {
          if (items.length < 3) return;
          const sorted = items.slice().sort((a, b) => a.box.x + a.box.w / 2 - (b.box.x + b.box.w / 2));
          const firstCx = sorted[0].box.x + sorted[0].box.w / 2;
          const lastCx = sorted[sorted.length - 1].box.x + sorted[sorted.length - 1].box.w / 2;
          const step = (lastCx - firstCx) / (sorted.length - 1);
          for (let i = 1; i < sorted.length - 1; i++) {
            const targetCx = firstCx + step * i;
            const curCx = sorted[i].box.x + sorted[i].box.w / 2;
            offsetElementWorld(sorted[i].el, targetCx - curCx, 0);
          }
        } else if (type === 'dist-v') {
          if (items.length < 3) return;
          const sorted = items.slice().sort((a, b) => a.box.y + a.box.h / 2 - (b.box.y + b.box.h / 2));
          const firstCy = sorted[0].box.y + sorted[0].box.h / 2;
          const lastCy = sorted[sorted.length - 1].box.y + sorted[sorted.length - 1].box.h / 2;
          const step = (lastCy - firstCy) / (sorted.length - 1);
          for (let i = 1; i < sorted.length - 1; i++) {
            const targetCy = firstCy + step * i;
            const curCy = sorted[i].box.y + sorted[i].box.h / 2;
            offsetElementWorld(sorted[i].el, 0, targetCy - curCy);
          }
        }

        drawOverlayRef.current?.(selectedElRef.current);
        onShapeModifiedRef.current?.();
        onSelectionChangeRef.current?.();
      },
      getSelectedStyle: () => {
        const el = selectedElRef.current;
        if (!el) return null;
        const tag = el.tagName.toLowerCase();
        const isHelperNode = (n: Element) =>
          n.id === PREVIEW_ID ||
          n.id === OVERLAY_ID ||
          n.id === 'draw-marquee-rect' ||
          n.id === 'editor-canvas-bg' ||
          n.id === 'editor-grid-rect' ||
          n.tagName.toLowerCase() === 'defs';
        const siblings = el.parentNode
          ? Array.from(el.parentNode.children).filter((c) => !isHelperNode(c))
          : [];
        const idx = siblings.indexOf(el);
        return {
          tag,
          fill: el.getAttribute('fill') || (tag === 'text' ? '#333333' : 'none'),
          stroke: el.getAttribute('stroke') || (tag === 'text' ? 'none' : '#333333'),
          strokeWidth: parseFloat(el.getAttribute('stroke-width') || (tag === 'text' ? '0' : '3')),
          fillOpacity: parseFloat(el.getAttribute('fill-opacity') || '1'),
          strokeOpacity: parseFloat(el.getAttribute('stroke-opacity') || '1'),
          strokeDasharray: el.getAttribute('stroke-dasharray') || '',
          text: tag === 'text' ? el.textContent || '' : undefined,
          fontSize: tag === 'text' ? parseFloat(el.getAttribute('font-size') || '28') : undefined,
          fontWeight:
            tag === 'text'
              ? el.getAttribute('data-weight-level') || el.getAttribute('font-weight') || 'normal'
              : undefined,
          fontFamily:
            tag === 'text'
              ? el.getAttribute('font-family') || "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif"
              : undefined,
          fontStyle: tag === 'text' ? el.getAttribute('font-style') || 'normal' : undefined,
          letterSpacing:
            tag === 'text' ? parseFloat(el.getAttribute('letter-spacing') || '0') || 0 : undefined,
          stackIndex: idx >= 0 ? idx + 1 : 1,
          stackTotal: Math.max(1, siblings.length),
        };
      },
      setSelectedTextProps: (props) => {
        const el = selectedElRef.current;
        if (!el || el.tagName.toLowerCase() !== 'text') return;
        if (props.text !== undefined) {
          el.textContent = props.text;
        }
        if (props.fontSize !== undefined && !isNaN(props.fontSize)) {
          el.setAttribute('font-size', String(Math.max(8, Math.min(240, props.fontSize))));
        }
        if (props.fontWeight !== undefined) {
          const level = props.fontWeight;
          el.setAttribute('data-weight-level', level);
          const fillCol = el.getAttribute('fill') && el.getAttribute('fill') !== 'none'
            ? el.getAttribute('fill')!
            : '#333333';
          if (level === 'light') {
            el.setAttribute('font-weight', '200');
            if (el.getAttribute('data-weight-stroke') === '1') {
              el.setAttribute('stroke', 'none');
              el.setAttribute('stroke-width', '0');
              el.removeAttribute('data-weight-stroke');
            }
          } else if (level === 'normal') {
            el.setAttribute('font-weight', '400');
            if (el.getAttribute('data-weight-stroke') === '1') {
              el.setAttribute('stroke', 'none');
              el.setAttribute('stroke-width', '0');
              el.removeAttribute('data-weight-stroke');
            }
          } else if (level === 'medium') {
            el.setAttribute('font-weight', '600');
            el.setAttribute('paint-order', 'stroke fill');
            el.setAttribute('stroke', fillCol);
            el.setAttribute('stroke-width', '0.9');
            el.setAttribute('stroke-linejoin', 'round');
            el.setAttribute('stroke-opacity', el.getAttribute('fill-opacity') || '1');
            el.setAttribute('data-weight-stroke', '1');
          } else if (level === 'bold') {
            el.setAttribute('font-weight', '900');
            el.setAttribute('paint-order', 'stroke fill');
            el.setAttribute('stroke', fillCol);
            el.setAttribute('stroke-width', '2.2');
            el.setAttribute('stroke-linejoin', 'round');
            el.setAttribute('stroke-opacity', el.getAttribute('fill-opacity') || '1');
            el.setAttribute('data-weight-stroke', '1');
          } else {
            el.setAttribute('font-weight', level);
          }
        }
        if (props.fontFamily !== undefined) {
          el.setAttribute('font-family', props.fontFamily);
          el.style.fontFamily = props.fontFamily;
        }
        if (props.fontStyle !== undefined) {
          el.setAttribute('font-style', props.fontStyle);
        }
        if (props.letterSpacing !== undefined && !isNaN(props.letterSpacing)) {
          el.setAttribute('letter-spacing', `${props.letterSpacing}px`);
        }
        drawOverlayRef.current?.(el);
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
      },
      setSelectedFill: (color: string) => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => {
          el.setAttribute('fill', color);
          if (el.tagName.toLowerCase() === 'text' && el.getAttribute('data-weight-stroke') === '1' && color !== 'none') {
            el.setAttribute('stroke', color);
          }
        });
        onShapeModifiedRef.current?.();
      },
      setSelectedStroke: (color: string) => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => el.setAttribute('stroke', color));
        onShapeModifiedRef.current?.();
      },
      setSelectedStrokeWidth: (w: number) => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => el.setAttribute('stroke-width', String(w)));
        onShapeModifiedRef.current?.();
      },
      setSelectedFillOpacity: (o: number) => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => {
          el.setAttribute('fill-opacity', String(o));
          if (el.tagName.toLowerCase() === 'text' && el.getAttribute('data-weight-stroke') === '1') {
            el.setAttribute('stroke-opacity', String(o));
          }
        });
        onShapeModifiedRef.current?.();
      },
      setSelectedStrokeOpacity: (o: number) => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => el.setAttribute('stroke-opacity', String(o)));
        onShapeModifiedRef.current?.();
      },
      setSelectedDash: (dashed: boolean) => {
        const targets =
          selectedElsRef.current.length > 0
            ? selectedElsRef.current
            : selectedElRef.current
              ? [selectedElRef.current]
              : [];
        if (targets.length === 0) return;
        targets.forEach((el) => {
          if (dashed) {
            el.setAttribute('stroke-dasharray', '6 4');
          } else {
            el.removeAttribute('stroke-dasharray');
          }
        });
        onShapeModifiedRef.current?.();
      },
      copySelected: () => {
        const el = selectedElRef.current;
        if (!el) return;
        clipboardRef.current = el.outerHTML;
      },
      pasteClipboard: () => {
        const html = clipboardRef.current;
        if (!html) return;
        const svg = getSvg();
        if (!svg) return;
        try {
          const doc = new DOMParser().parseFromString(
            '<svg xmlns="http://www.w3.org/2000/svg">' + html + '</svg>',
            'image/svg+xml'
          );
          const src = doc.documentElement.firstElementChild as SVGElement | null;
          if (!src) return;
          const clone = src.cloneNode(true) as SVGElement;
          clone.removeAttribute('id');
          clone.removeAttribute('data-layer-id');
          clone.removeAttribute('data-bezier');
          // 偏移 20,20，累加到已有 transform 前
          const curT = clone.getAttribute('transform') || '';
          clone.setAttribute('transform', 'translate(20 20) ' + curT);
          const layer = getCurrentLayerG();
          (layer || svg).appendChild(clone);
          selectedElRef.current = clone as SVGGraphicsElement;
          drawOverlayRef.current?.(clone as SVGGraphicsElement);
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
        } catch { /* ignore */ }
      },
      getLayers: () => listLayers(),
      addLayer: () => addLayerFn(),
      renameLayer: (id: number, name: string) => renameLayerFn(id, name),
      deleteLayer: (id: number) => deleteLayerFn(id),
      setCurrentLayer: (id: number) => setCurrentLayerFn(id),
      moveLayerUp: (id: number) => moveLayerUpFn(id),
      moveLayerDown: (id: number) => moveLayerDownFn(id),
      setLayerVisible: (id: number, v: boolean) => setLayerVisibleFn(id, v),
      raiseSelected: () => {
        const el = selectedElRef.current;
        if (!el) return;
        const parent = el.parentNode;
        if (!parent) return;
        const isHelper = (n: Element) =>
          n.id === PREVIEW_ID ||
          n.id === OVERLAY_ID ||
          n.id === 'draw-marquee-rect' ||
          n.id === 'editor-canvas-bg' ||
          n.id === 'editor-grid-rect' ||
          n.tagName.toLowerCase() === 'defs';
        let next = el.nextElementSibling;
        while (next && isHelper(next)) {
          next = next.nextElementSibling;
        }
        if (next) {
          parent.insertBefore(next, el);
          pushLayersRef.current();
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
        }
      },
      lowerSelected: () => {
        const el = selectedElRef.current;
        if (!el) return;
        const parent = el.parentNode;
        if (!parent) return;
        const isHelper = (n: Element) =>
          n.id === PREVIEW_ID ||
          n.id === OVERLAY_ID ||
          n.id === 'draw-marquee-rect' ||
          n.id === 'editor-canvas-bg' ||
          n.id === 'editor-grid-rect' ||
          n.tagName.toLowerCase() === 'defs';
        let prev = el.previousElementSibling;
        while (prev && isHelper(prev)) {
          prev = prev.previousElementSibling;
        }
        if (prev) {
          parent.insertBefore(el, prev);
          pushLayersRef.current();
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
        }
      },
      bringToFront: () => {
        const el = selectedElRef.current;
        if (!el) return;
        const parent = el.parentNode;
        if (!parent) return;
        const ov = parent.querySelector('#' + OVERLAY_ID);
        if (ov && ov.parentNode === parent) {
          parent.insertBefore(el, ov);
        } else {
          parent.appendChild(el);
        }
        pushLayersRef.current();
        onShapeModifiedRef.current?.();
        onSelectionChangeRef.current?.();
      },
      sendToBack: () => {
        const el = selectedElRef.current;
        if (!el) return;
        const parent = el.parentNode;
        if (!parent) return;
        const isHelper = (n: Element) =>
          n.id === 'editor-canvas-bg' ||
          n.id === 'editor-grid-rect' ||
          n.tagName.toLowerCase() === 'defs';
        const firstReal = Array.from(parent.children).find((c) => !isHelper(c));
        if (firstReal && firstReal !== el) {
          parent.insertBefore(el, firstReal);
          pushLayersRef.current();
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
        }
      },
    }), []);

    // ============ 绘制事件 ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      const ns = 'http://www.w3.org/2000/svg';

      const removeAllPreviews = () => {
        const svg = getSvg();
        if (!svg) return;
        svg.querySelectorAll('#' + PREVIEW_ID).forEach((n) => n.remove());
      };

      const createPreview = (tag: string, start: { x: number; y: number }) => {
        const svg = getSvg();
        if (!svg) return null;
        removeAllPreviews();
        const el = document.createElementNS(ns, tag);
        el.setAttribute('id', PREVIEW_ID);
        el.setAttribute('fill', 'none');
        el.setAttribute('stroke', '#f9cf00');
        el.setAttribute('stroke-width', '2');
        el.setAttribute('stroke-dasharray', '4 4');
        el.setAttribute('pointer-events', 'none');
        if (tag === 'circle') {
          el.setAttribute('cx', String(start.x));
          el.setAttribute('cy', String(start.y));
          el.setAttribute('r', '0');
        } else if (tag === 'ellipse') {
          el.setAttribute('cx', String(start.x));
          el.setAttribute('cy', String(start.y));
          el.setAttribute('rx', '0');
          el.setAttribute('ry', '0');
        } else if (tag === 'rect') {
          el.setAttribute('x', String(start.x));
          el.setAttribute('y', String(start.y));
          el.setAttribute('width', '0');
          el.setAttribute('height', '0');
        } else if (tag === 'line') {
          el.setAttribute('x1', String(start.x));
          el.setAttribute('y1', String(start.y));
          el.setAttribute('x2', String(start.x));
          el.setAttribute('y2', String(start.y));
        } else if (tag === 'polygon') {
          el.setAttribute('points', start.x + ',' + start.y);
        } else if (tag === 'path') {
          el.setAttribute('d', 'M ' + start.x + ' ' + start.y);
        }
        svg.appendChild(el);
        return el;
      };

      /** 形状库工具：用真实形状做预览（随拖拽实时变形） */
      const createShapePreview = (start: { x: number; y: number }) => {
        const svg = getSvg();
        if (!svg) return null;
        const key = shapeKeyRef.current;
        if (!key) return null;
        const def = findShape(key);
        if (!def) return null;
        removeAllPreviews();
        const { tag, attrs } = def.generate(1, 1);
        const el = document.createElementNS(ns, tag);
        el.setAttribute('id', PREVIEW_ID);
        el.setAttribute('data-shape-key', key);
        el.setAttribute('fill', 'none');
        el.setAttribute('stroke', '#f9cf00');
        el.setAttribute('stroke-width', '2');
        el.setAttribute('stroke-dasharray', '4 4');
        el.setAttribute('pointer-events', 'none');
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        el.setAttribute('transform', `translate(${start.x} ${start.y})`);
        svg.appendChild(el);
        return el;
      };

      const updatePreview = (el: Element, start: { x: number; y: number }, cur: { x: number; y: number }) => {
        // 形状库预览：用 generate 重新生成属性
        const shapeKeyAttr = el.getAttribute('data-shape-key');
        if (shapeKeyAttr) {
          const def = findShape(shapeKeyAttr);
          if (!def) return;
          const dx = cur.x - start.x;
          const dy = cur.y - start.y;
          const unit = def.generate(1, 1);

          if (unit.tag === 'circle') {
            el.setAttribute('cx', '0');
            el.setAttribute('cy', '0');
            el.setAttribute('r', String(Math.sqrt(dx * dx + dy * dy)));
            el.setAttribute('transform', `translate(${start.x} ${start.y})`);
            return;
          }

          if (unit.tag === 'line') {
            // 【v9 修复】清掉 createShapePreview 加的 transform，否则坐标双重平移
            el.removeAttribute('transform');
            el.setAttribute('x1', String(start.x));
            el.setAttribute('y1', String(start.y));
            el.setAttribute('x2', String(cur.x));
            el.setAttribute('y2', String(cur.y));
            return;
          }

          // 【v8】bbox 角落锚点，方向自适应，不翻转
          Object.entries(unit.attrs).forEach(([k, v]) => el.setAttribute(k, v));

          let bb = (el as any).__unitBBox as { x: number; y: number; w: number; h: number } | null;
          if (!bb) {
            try {
              const raw = (el as unknown as SVGGraphicsElement).getBBox();
              if (raw.width > 0.001 && raw.height > 0.001) {
                bb = { x: raw.x, y: raw.y, w: raw.width, h: raw.height };
                (el as any).__unitBBox = bb;
              }
            } catch { /* ignore */ }
          }
          if (!bb) return;

          const goLeft = dx < 0;
          const goUp = dy < 0;
          // 锚点：拖拽方向对角的那个角
          const anchorX = goLeft ? bb.x + bb.w : bb.x;
          const anchorY = goUp ? bb.y + bb.h : bb.y;

          const w = Math.max(Math.abs(dx), 0.1);
          const h = Math.max(Math.abs(dy), 0.1);
          const scaleX = w / bb.w;
          const scaleY = h / bb.h;

          const tx = start.x - anchorX * scaleX;
          const ty = start.y - anchorY * scaleY;
          el.setAttribute('transform', `translate(${tx} ${ty}) scale(${scaleX} ${scaleY})`);
          el.setAttribute('vector-effect', 'non-scaling-stroke');
          return;
        }
        const tag = el.tagName.toLowerCase();
        if (tag === 'circle') {
          const dx = cur.x - start.x, dy = cur.y - start.y;
          el.setAttribute('r', String(Math.sqrt(dx * dx + dy * dy)));
        } else if (tag === 'ellipse') {
          el.setAttribute('rx', String(Math.abs(cur.x - start.x)));
          el.setAttribute('ry', String(Math.abs(cur.y - start.y)));
        } else if (tag === 'rect') {
          el.setAttribute('x', String(Math.min(start.x, cur.x)));
          el.setAttribute('y', String(Math.min(start.y, cur.y)));
          el.setAttribute('width', String(Math.abs(cur.x - start.x)));
          el.setAttribute('height', String(Math.abs(cur.y - start.y)));
        } else if (tag === 'line') {
          el.setAttribute('x2', String(cur.x));
          el.setAttribute('y2', String(cur.y));
        } else if (tag === 'polygon') {
          const dx = cur.x - start.x, dy = cur.y - start.y;
          el.setAttribute('points', polygonPoints(start.x, start.y, Math.sqrt(dx * dx + dy * dy), 6));
        }
      };

      const handlePointerDown = (e: PointerEvent) => {
        const t = toolRef.current;
        // === DEBUG 埋点 ===
        try {
          const svgD = getSvg();
          if (svgD) {
            const r = svgD.getBoundingClientRect();
            const ctm = svgD.getScreenCTM();
            console.log('[DOWN]', JSON.stringify({
              tool: t,
              屏幕: [Math.round(e.clientX), Math.round(e.clientY)],
              'svg.rect': [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
              viewBox: svgD.getAttribute('viewBox'),
              'w/h attr': [svgD.getAttribute('width'), svgD.getAttribute('height')],
              'CSS w/h': [getComputedStyle(svgD).width, getComputedStyle(svgD).height],
              CTM: ctm ? [ctm.a.toFixed(3), ctm.d.toFixed(3), Math.round(ctm.e), Math.round(ctm.f)] : null,
              'layer_g_transform': (() => {
                const g = svgD.querySelector('g[data-layer-id]');
                return g ? g.getAttribute('transform') : null;
              })(),
            }));
          }
        } catch(err) { console.log('[DOWN] err', err); }
        // === END DEBUG ===
        if (t === 'select') return;
        const start = screenToSvg(e.clientX, e.clientY);
        if (!start) return;
        e.preventDefault();
        e.stopPropagation();

        if (t === 'text') {
          const svg = getSvg();
          if (!svg) return;
          isDrawingRef.current = false;
          dragStartRef.current = null;
          const el = document.createElementNS(ns, 'text');
          el.setAttribute('x', String(Math.round(start.x)));
          el.setAttribute('y', String(Math.round(start.y)));
          el.setAttribute('fill', DEFAULT_STYLE.textFill);
          el.setAttribute('stroke', 'none');
          el.setAttribute('stroke-width', '0');
          el.setAttribute('font-size', '28');
          el.setAttribute('font-weight', '400');
          el.setAttribute('data-weight-level', 'normal');
          el.setAttribute('font-family', "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif");
          el.style.fontFamily = "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
          el.setAttribute('pointer-events', 'all');
          el.style.userSelect = 'none';
          el.textContent = '双击或右侧编辑文字';
          const layer = getCurrentLayerG();
          (layer || svg).appendChild(el);
          selectedElRef.current = el as unknown as SVGGraphicsElement;
          selectedElsRef.current = [el as unknown as SVGGraphicsElement];
          drawOverlayRef.current?.(el as unknown as SVGGraphicsElement);
          onShapeAddedRef.current({
            tag: 'text',
            x: start.x,
            y: start.y,
            text: '双击或右侧编辑文字',
          });
          onSelectionChangeRef.current?.();
          return;
        }

        isDrawingRef.current = true;
        dragStartRef.current = start;

        if (t === 'pencil') {
          pencilPointsRef.current = [start];
          createPreview('path', start);
        } else if (t === 'bezier') {
          // 贝塞尔：创建一个初始 path 预览
          const preview = createPreview('path', start);
          if (preview) {
            preview.setAttribute('d', `M ${start.x} ${start.y} C ${start.x} ${start.y} ${start.x} ${start.y} ${start.x} ${start.y}`);
          }
        } else if (t === 'shape') {
          // 形状库：用真实形状做预览
          createShapePreview(start);
        } else {
          const tagMap: Record<string, string> = {
            circle: 'circle', ellipse: 'ellipse', rect: 'rect',
            line: 'line', polygon: 'polygon',
          };
          const tag = tagMap[t];
          if (tag) createPreview(tag, start);
        }
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (!isDrawingRef.current || toolRef.current === 'select') return;
        const cur = screenToSvg(e.clientX, e.clientY);
        if (!cur) return;
        const t = toolRef.current;
        const svg = getSvg();
        const preview = svg?.querySelector('#' + PREVIEW_ID);
        if (t === 'pencil') {
          pencilPointsRef.current.push(cur);
          if (preview) {
            const d = 'M ' + pencilPointsRef.current.map(p => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' L ');
            preview.setAttribute('d', d);
          }
          return;
        }
        if (t === 'bezier') {
          const st = dragStartRef.current;
          if (!st || !preview) return;
          const c1 = { x: st.x + (cur.x - st.x) / 3, y: st.y + (cur.y - st.y) / 3 };
          const c2 = { x: st.x + (cur.x - st.x) * 2 / 3, y: st.y + (cur.y - st.y) * 2 / 3 };
          preview.setAttribute('d', `M ${st.x} ${st.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${cur.x} ${cur.y}`);
          return;
        }
        if (!dragStartRef.current) return;
        if (preview) updatePreview(preview, dragStartRef.current, cur);
      };

      const handlePointerUp = (e: PointerEvent) => {
        if (!isDrawingRef.current || toolRef.current === 'select') return;
        const t = toolRef.current;
        const cur = screenToSvg(e.clientX, e.clientY);
        isDrawingRef.current = false;
        const start = dragStartRef.current;
        dragStartRef.current = null;
        const svg = getSvg();
        if (!svg) return;
        const preview = svg.querySelector('#' + PREVIEW_ID);
        let shape: NewShape | null = null;

        if (t === 'pencil') {
          const pts = pencilPointsRef.current;
          pencilPointsRef.current = [];
          if (pts.length > 2) {
            const d = 'M ' + pts.map(p => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' L ');
            shape = { tag: 'path', x: pts[0].x, y: pts[0].y, d };
          }
        } else if (start && cur) {
          if (t === 'circle') {
            const dx = cur.x - start.x, dy = cur.y - start.y;
            const r = Math.sqrt(dx * dx + dy * dy);
            if (r > 3) shape = { tag: 'circle', x: start.x, y: start.y, r };
          } else if (t === 'rect') {
            const x = Math.min(start.x, cur.x), y = Math.min(start.y, cur.y);
            const w = Math.abs(cur.x - start.x), h = Math.abs(cur.y - start.y);
            if (w > 3 && h > 3) shape = { tag: 'rect', x, y, w, h };
          } else if (t === 'line') {
            const dx = cur.x - start.x, dy = cur.y - start.y;
            if (Math.sqrt(dx * dx + dy * dy) > 3) {
              shape = { tag: 'line', x: start.x, y: start.y, x2: cur.x, y2: cur.y };
            }
          } else if (t === 'polygon') {
            const dx = cur.x - start.x, dy = cur.y - start.y;
            const r = Math.sqrt(dx * dx + dy * dy);
            if (r > 5) shape = { tag: 'polygon', x: start.x, y: start.y, r, sides: 6 };
          } else if (t === 'bezier') {
            const dx = cur.x - start.x, dy = cur.y - start.y;
            if (Math.sqrt(dx * dx + dy * dy) > 5) {
              const c1 = { x: start.x + dx / 3, y: start.y + dy / 3 };
              const c2 = { x: start.x + dx * 2 / 3, y: start.y + dy * 2 / 3 };
              const d = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${cur.x.toFixed(2)} ${cur.y.toFixed(2)}`;
              shape = { tag: 'path', x: start.x, y: start.y, d };
            }
          } else if (t === 'shape' && shapeKeyRef.current) {
            const w = Math.abs(cur.x - start.x);
            const h = Math.abs(cur.y - start.y);
            if (w > 3 && h > 3) {
              // 【v9 修复】记录真实 start/cur 坐标，最终创建时用有符号 dx/dy 判断方向
              // 之前 fallback (shape.x + shape.w) 恒为 start.x + |dx| → 往左上拖时方向误判 → 松手瞬移
              shape = {
                tag: 'path',
                x: start.x, y: start.y, w, h,
                shapeKey: shapeKeyRef.current,
                startX: start.x, startY: start.y,
                curX: cur.x, curY: cur.y,
              } as any;
            }
          }
        }

        // 【v8】延迟移除预览，避免"预览消失→最终元素出现"之间的空白帧
        if (preview) {
          const _p = preview;
          requestAnimationFrame(() => { try { _p.remove(); } catch { /* ignore */ } });
        }
        if (shape && shape.shapeKey) {
          const def = findShape(shape.shapeKey);
          if (def) {
            const unit = def.generate(1, 1);
            const tag = unit.tag;
            const el = document.createElementNS(ns, tag);
            applyDefaultStyle(el);

            const _startX = (shape as any).startX ?? shape.x;
            const _startY = (shape as any).startY ?? shape.y;
            const _sxFallback = (shape as any).sx ?? 1;
            const _syFallback = (shape as any).sy ?? 1;
            const _curX = (shape as any).curX ?? (shape.x + shape.w! * _sxFallback);
            const _curY = (shape as any).curY ?? (shape.y + shape.h! * _syFallback);

            if (tag === 'circle') {
              el.setAttribute('cx', '0');
              el.setAttribute('cy', '0');
              el.setAttribute('r', String(Math.sqrt((_curX - _startX) ** 2 + (_curY - _startY) ** 2)));
              el.setAttribute('transform', `translate(${_startX} ${_startY})`);
              const layer = getCurrentLayerG();
              (layer || svg).appendChild(el);
              onShapeAddedRef.current(shape);
              return;
            }

            if (tag === 'line') {
              el.setAttribute('x1', String(_startX));
              el.setAttribute('y1', String(_startY));
              el.setAttribute('x2', String(_curX));
              el.setAttribute('y2', String(_curY));
              const layer = getCurrentLayerG();
              (layer || svg).appendChild(el);
              onShapeAddedRef.current(shape);
              return;
            }

            Object.entries(unit.attrs).forEach(([k, v]) => el.setAttribute(k, v));

            const layerTmp = getCurrentLayerG();
            (layerTmp || svg).appendChild(el);

            let bb: { x: number; y: number; w: number; h: number } | null = null;
            try {
              const raw = (el as unknown as SVGGraphicsElement).getBBox();
              if (raw.width > 0.001 && raw.height > 0.001) {
                bb = { x: raw.x, y: raw.y, w: raw.width, h: raw.height };
              }
            } catch { /* ignore */ }

            if (bb) {
              const dx = _curX - _startX;
              const dy = _curY - _startY;
              const goLeft = dx < 0;
              const goUp = dy < 0;
              const anchorX = goLeft ? bb.x + bb.w : bb.x;
              const anchorY = goUp ? bb.y + bb.h : bb.y;

              const w = Math.max(Math.abs(dx), 0.1);
              const h = Math.max(Math.abs(dy), 0.1);
              const scaleX = w / bb.w;
              const scaleY = h / bb.h;

              const tx = _startX - anchorX * scaleX;
              const ty = _startY - anchorY * scaleY;
              el.setAttribute('transform', `translate(${tx} ${ty}) scale(${scaleX} ${scaleY})`);
              el.setAttribute('vector-effect', 'non-scaling-stroke');
            }

            if (shape.shapeKey === 'curve') {
              el.setAttribute('data-bezier', '1');
            }
            onShapeAddedRef.current(shape);
          }
        } else if (shape) {
          const el = document.createElementNS(ns, shape.tag);
          applyDefaultStyle(el);
          if (shape.tag === 'circle') {
            el.setAttribute('cx', String(shape.x));
            el.setAttribute('cy', String(shape.y));
            el.setAttribute('r', String(shape.r));
          } else if (shape.tag === 'ellipse') {
            el.setAttribute('cx', String(shape.x));
            el.setAttribute('cy', String(shape.y));
            el.setAttribute('rx', String(shape.rx));
            el.setAttribute('ry', String(shape.ry));
          } else if (shape.tag === 'rect') {
            el.setAttribute('x', String(shape.x));
            el.setAttribute('y', String(shape.y));
            el.setAttribute('width', String(shape.w));
            el.setAttribute('height', String(shape.h));
          } else if (shape.tag === 'line') {
            el.setAttribute('x1', String(shape.x));
            el.setAttribute('y1', String(shape.y));
            el.setAttribute('x2', String(shape.x2));
            el.setAttribute('y2', String(shape.y2));
          } else if (shape.tag === 'polygon') {
            el.setAttribute('points', polygonPoints(shape.x, shape.y, shape.r!, shape.sides!));
          } else if (shape.tag === 'path') {
            el.setAttribute('d', shape.d!);
            // 判断是否为贝塞尔曲线（我们创建的 path 里有 " C "）
            if (/\sC\s/.test(shape.d || '')) {
              el.setAttribute('data-bezier', '1');
            }
          }
          const layer = getCurrentLayerG();
          (layer || svg).appendChild(el);
          onShapeAddedRef.current(shape);
        }
      };

      const handleClick = () => {
        if (toolRef.current === 'select') onCanvasClickRef.current?.();
      };

      c.addEventListener('pointerdown', handlePointerDown);
      document.addEventListener('pointermove', handlePointerMove);
      document.addEventListener('pointerup', handlePointerUp);
      c.addEventListener('click', handleClick);
      return () => {
        c.removeEventListener('pointerdown', handlePointerDown);
        document.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('pointerup', handlePointerUp);
        c.removeEventListener('click', handleClick);
      };
    }, []);

    // ============ 选择模式：选中 / 移动 / 拉伸 ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      const ns = 'http://www.w3.org/2000/svg';

      /**
       * 获取元素的局部包围盒（不含自身 transform，与元素属性 x/y/cx/cy/d 同坐标系）。
       * 注意：resize 时增量 dx/dy 是世界坐标增量，只有当元素仅含 translate 时才与局部一致；
       * 若将来加入 scale 元素编辑，需在此处除以 scale。
       */
      const getBBox = (el: SVGGraphicsElement) => {
        try {
          const b = el.getBBox();
          const res: any = { x: b.x, y: b.y, w: b.width, h: b.height };
          res.__origAttrX = parseFloat(el.getAttribute('x') || '0');
          res.__origAttrY = parseFloat(el.getAttribute('y') || '0');
          res.__origFontSize = parseFloat(el.getAttribute('font-size') || '28') || 28;
          return res as { x: number; y: number; w: number; h: number };
        } catch {
          return { x: 0, y: 0, w: 0, h: 0 };
        }
      };

      /** 元素在 SVG 画布上的实际包围盒（局部 bbox 应用自身 translate/scale 后） */
      const getWorldBBox = (el: SVGGraphicsElement) => {
        try {
          const L = el.getBBox();
          const tr = el.getAttribute('transform') || '';
          const tM = tr.match(/translate\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
          const sM = tr.match(/scale\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
          const tx = tM ? parseFloat(tM[1]) : 0;
          const ty = tM ? parseFloat(tM[2]) : 0;
          const sx = sM ? parseFloat(sM[1]) : 1;
          const sy = sM ? parseFloat(sM[2]) : 1;
          return {
            x: tx + L.x * sx,
            y: ty + L.y * sy,
            w: L.width * sx,
            h: L.height * sy,
          };
        } catch {
          return { x: 0, y: 0, w: 0, h: 0 };
        }
      };

      const removeOverlay = () => {
        const svg = getSvg();
        if (!svg) return;
        const ov = svg.querySelector('#' + OVERLAY_ID);
        if (ov) ov.remove();
      };

      const drawOverlay = (el: SVGGraphicsElement | null) => {
        const svg = getSvg();
        if (!svg) return;
        removeOverlay();
        const multiEls = selectedElsRef.current.filter((item) => item && item.isConnected);
        if (!el && multiEls.length === 0) return;

        // 当选中 2 个及以上图形时，绘制多选联合框和各图形高亮虚线框
        if (multiEls.length > 1) {
          const ov = document.createElementNS(ns, 'g');
          ov.setAttribute('id', OVERLAY_ID);
          ov.setAttribute('pointer-events', 'none');
          let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;
          multiEls.forEach((item) => {
            const wb = getElementWorldBox(item);
            if (wb.w <= 0 && wb.h <= 0) return;
            minX = Math.min(minX, wb.x);
            minY = Math.min(minY, wb.y);
            maxX = Math.max(maxX, wb.x + wb.w);
            maxY = Math.max(maxY, wb.y + wb.h);
            const itemRect = document.createElementNS(ns, 'rect');
            itemRect.setAttribute('x', String(wb.x));
            itemRect.setAttribute('y', String(wb.y));
            itemRect.setAttribute('width', String(Math.max(1, wb.w)));
            itemRect.setAttribute('height', String(Math.max(1, wb.h)));
            itemRect.setAttribute('fill', 'none');
            itemRect.setAttribute('stroke', item === el ? '#f9cf00' : '#38bdf8');
            itemRect.setAttribute('stroke-width', '1.5');
            itemRect.setAttribute('stroke-dasharray', '4 3');
            ov.appendChild(itemRect);
          });
          if (isFinite(minX) && isFinite(minY)) {
            const unionRect = document.createElementNS(ns, 'rect');
            unionRect.setAttribute('x', String(minX - 4));
            unionRect.setAttribute('y', String(minY - 4));
            unionRect.setAttribute('width', String(Math.max(2, maxX - minX + 8)));
            unionRect.setAttribute('height', String(Math.max(2, maxY - minY + 8)));
            unionRect.setAttribute('fill', 'rgba(56, 189, 248, 0.04)');
            unionRect.setAttribute('stroke', '#f9cf00');
            unionRect.setAttribute('stroke-width', '1');
            unionRect.setAttribute('stroke-dasharray', '6 4');
            ov.appendChild(unionRect);
          }
          svg.appendChild(ov);
          return;
        }

        if (!el) return;
        const tag = el.tagName.toLowerCase();
        // 用元素局部坐标系的 bbox；overlay 会应用元素自己的 transform，
        // 因此 overlay 内的坐标与元素局部坐标一致，视觉上自然对齐。
        const lb = el.getBBox();
        const b = { x: lb.x, y: lb.y, w: lb.width, h: lb.height };

        const ov = document.createElementNS(ns, 'g');
        ov.setAttribute('id', OVERLAY_ID);
        ov.setAttribute('pointer-events', 'none');
        // 让 overlay 跟随元素的 transform（平移/缩放/旋转）
        const elTransform0 = el.getAttribute('transform');
        if (elTransform0) ov.setAttribute('transform', elTransform0);

        // 贝塞尔曲线特殊处理：4 个控制点（p0, c1, c2, p3）
        if (tag === 'path' && el.getAttribute('data-bezier') === '1') {
          const b = parseBezier(el.getAttribute('d') || '');
          if (b) {
            // 反向缩放：抵消 overlay 跟随的 el transform，让手柄保持屏幕固定尺寸
            const _curveTr = el.getAttribute('transform') || '';
            const _curveSm = _curveTr.match(/scale\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
            const _curveInvSx = _curveSm ? 1 / Math.max(0.0001, Math.abs(parseFloat(_curveSm[1]))) : 1;
            const _curveInvSy = _curveSm ? 1 / Math.max(0.0001, Math.abs(parseFloat(_curveSm[2]))) : 1;
            // 控制柄连线
            for (let i = 0; i < b.controls.length; i++) {
              const c1 = b.controls[i][0];
              const c2 = b.controls[i][1];
              const a0 = b.anchors[i];
              const a1 = b.anchors[i + 1];
              const line1 = document.createElementNS(ns, 'line');
              line1.setAttribute('x1', String(a0.x));
              line1.setAttribute('y1', String(a0.y));
              line1.setAttribute('x2', String(c1.x));
              line1.setAttribute('y2', String(c1.y));
              line1.setAttribute('stroke', 'rgba(249,207,0,0.6)');
              line1.setAttribute('stroke-width', '1');
              line1.setAttribute('vector-effect', 'non-scaling-stroke');
              line1.setAttribute('pointer-events', 'none');
              ov.appendChild(line1);
              const line2 = document.createElementNS(ns, 'line');
              line2.setAttribute('x1', String(c2.x));
              line2.setAttribute('y1', String(c2.y));
              line2.setAttribute('x2', String(a1.x));
              line2.setAttribute('y2', String(a1.y));
              line2.setAttribute('stroke', 'rgba(249,207,0,0.6)');
              line2.setAttribute('stroke-width', '1');
              line2.setAttribute('vector-effect', 'non-scaling-stroke');
              line2.setAttribute('pointer-events', 'none');
              ov.appendChild(line2);
            }
            // 锚点（白方块）
            for (let i = 0; i < b.anchors.length; i++) {
              const a = b.anchors[i];
              const rect = document.createElementNS(ns, 'rect');
              rect.setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') scale(' + _curveInvSx + ' ' + _curveInvSy + ')');
              rect.setAttribute('x', '-5');
              rect.setAttribute('y', '-5');
              rect.setAttribute('width', '10');
              rect.setAttribute('height', '10');
              rect.setAttribute('fill', '#ffffff');
              rect.setAttribute('stroke', '#000000');
              rect.setAttribute('stroke-width', '1.5');
              rect.setAttribute('data-handle', `anchor-${i}`);
              rect.setAttribute('pointer-events', 'auto');
              rect.style.cursor = 'pointer';
              ov.appendChild(rect);
            }
            // 控制点（黄圆点）
            for (let i = 0; i < b.controls.length; i++) {
              for (let j = 0; j < 2; j++) {
                const c = b.controls[i][j];
                const circle = document.createElementNS(ns, 'circle');
                circle.setAttribute('transform', 'translate(' + c.x + ' ' + c.y + ') scale(' + _curveInvSx + ' ' + _curveInvSy + ')');
                circle.setAttribute('cx', '0');
                circle.setAttribute('cy', '0');
                circle.setAttribute('r', '5');
                circle.setAttribute('fill', '#f9cf00');
                circle.setAttribute('stroke', '#000000');
                circle.setAttribute('stroke-width', '1.5');
                circle.setAttribute('data-handle', `ctrl-${i}-${j}`);
                circle.setAttribute('pointer-events', 'auto');
                circle.style.cursor = 'pointer';
                ov.appendChild(circle);
              }
            }
            svg.appendChild(ov);
            return;
          }
        }

        // line 特殊处理：只有两个端点圆点手柄
        if (tag === 'line') {
          const x1 = parseFloat(el.getAttribute('x1') || '0');
          const y1 = parseFloat(el.getAttribute('y1') || '0');
          const x2 = parseFloat(el.getAttribute('x2') || '0');
          const y2 = parseFloat(el.getAttribute('y2') || '0');

          const pts: [string, number, number][] = [
            ['p1', x1, y1],
            ['p2', x2, y2],
          ];
          for (const [name, px, py] of pts) {
            const c = document.createElementNS(ns, 'circle');
            c.setAttribute('cx', String(px));
            c.setAttribute('cy', String(py));
            c.setAttribute('r', '6');
            c.setAttribute('fill', '#ffffff');
            c.setAttribute('stroke', '#f9cf00');
            c.setAttribute('stroke-width', '2');
            c.setAttribute('data-handle', name);
            c.setAttribute('pointer-events', 'auto');
            c.style.cursor = 'pointer';
            ov.appendChild(c);
          }
          svg.appendChild(ov);
          return;
        }

        if (b.w <= 0 || b.h <= 0) return;

        // 虚线框：用原元素浅克隆，贴合形状
        let frame: SVGElement;
        if (tag === 'rect' || tag === 'circle' || tag === 'ellipse' || tag === 'polygon' || tag === 'path') {
          frame = el.cloneNode(false) as SVGElement;
          frame.removeAttribute('data-layer-id');
          frame.removeAttribute('data-bezier');
          // overlay 已应用 el 的 transform，frame 必须去掉避免双重变换
          frame.removeAttribute('transform');
          frame.setAttribute('fill', 'none');
          frame.setAttribute('stroke', '#f9cf00');
          frame.setAttribute('stroke-width', '1.5');
          frame.setAttribute('stroke-dasharray', '4 3');
          frame.setAttribute('pointer-events', 'none');
        } else {
          frame = document.createElementNS(ns, 'rect');
          frame.setAttribute('x', String(b.x));
          frame.setAttribute('y', String(b.y));
          frame.setAttribute('width', String(b.w));
          frame.setAttribute('height', String(b.h));
          frame.setAttribute('fill', 'none');
          frame.setAttribute('stroke', '#f9cf00');
          frame.setAttribute('stroke-width', '1');
          frame.setAttribute('stroke-dasharray', '4 3');
          frame.setAttribute('pointer-events', 'none');
        }
        ov.appendChild(frame);

        const hs = 8;
        const _sm = (el.getAttribute('transform') || '').match(/scale\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
        const _invSx = _sm ? 1 / Math.max(0.0001, Math.abs(parseFloat(_sm[1]))) : 1;
        const _invSy = _sm ? 1 / Math.max(0.0001, Math.abs(parseFloat(_sm[2]))) : 1;
        const handles: [string, number, number][] = [
          ['nw', b.x, b.y],
          ['ne', b.x + b.w, b.y],
          ['se', b.x + b.w, b.y + b.h],
          ['sw', b.x, b.y + b.h],
        ];
        for (const [name, hx, hy] of handles) {
          const r = document.createElementNS(ns, 'rect');
          r.setAttribute('transform', 'translate(' + hx + ' ' + hy + ') scale(' + _invSx + ' ' + _invSy + ')');
          r.setAttribute('x', String(-hs / 2));
          r.setAttribute('y', String(-hs / 2));
          r.setAttribute('width', String(hs));
          r.setAttribute('height', String(hs));
          r.setAttribute('fill', '#ffffff');
          r.setAttribute('stroke', '#f9cf00');
          r.setAttribute('stroke-width', '1.5');
          r.setAttribute('data-handle', name);
          r.setAttribute('pointer-events', 'auto');
          r.style.cursor =
            (name === 'nw' || name === 'se') ? 'nwse-resize' : 'nesw-resize';
          ov.appendChild(r);
        }

        // 旋转手柄
        const rotY = b.y - 30 * _invSy;
        const rotLine = document.createElementNS(ns, 'line');
        rotLine.setAttribute('x1', String(b.x + b.w / 2));
        rotLine.setAttribute('y1', String(b.y));
        rotLine.setAttribute('x2', String(b.x + b.w / 2));
        rotLine.setAttribute('y2', String(rotY));
        rotLine.setAttribute('stroke', '#f9cf00');
        rotLine.setAttribute('stroke-width', '1');
        rotLine.setAttribute('vector-effect', 'non-scaling-stroke');
        ov.appendChild(rotLine);
        const rotHandle = document.createElementNS(ns, 'circle');
        rotHandle.setAttribute('cx', '0');
        rotHandle.setAttribute('cy', '0');
        rotHandle.setAttribute('transform', 'translate(' + (b.x + b.w / 2) + ' ' + rotY + ') scale(' + _invSx + ' ' + _invSy + ')');
        rotHandle.setAttribute('r', '6');
        rotHandle.setAttribute('fill', '#ffffff');
        rotHandle.setAttribute('stroke', '#f9cf00');
        rotHandle.setAttribute('stroke-width', '1.5');
        rotHandle.setAttribute('data-handle', 'rotate');
        rotHandle.setAttribute('pointer-events', 'auto');
        rotHandle.style.cursor = 'grab';
        ov.appendChild(rotHandle);

        svg.appendChild(ov);
      };
      drawOverlayRef.current = drawOverlay;

      const moveElement = (el: SVGGraphicsElement, b: { x: number; y: number; w: number; h: number }, dx: number, dy: number) => {
        const tag = el.tagName.toLowerCase();
        // rect/circle/ellipse/line 的属性是局部坐标，用 __localBBox 避免加 translate 跳位
        const L = ((b as any).__localBBox as { x: number; y: number; width: number; height: number } | undefined) || { x: b.x, y: b.y, width: b.w, height: b.h };
        if (tag === 'circle' || tag === 'ellipse') {
          el.setAttribute('cx', String(L.x + L.width / 2 + dx));
          el.setAttribute('cy', String(L.y + L.height / 2 + dy));
        } else if (tag === 'rect') {
          el.setAttribute('x', String(L.x + dx));
          el.setAttribute('y', String(L.y + dy));
        } else if (tag === 'text') {
          const ox = typeof (b as any).__origAttrX === 'number' ? (b as any).__origAttrX : parseFloat(el.getAttribute('x') || '0');
          const oy = typeof (b as any).__origAttrY === 'number' ? (b as any).__origAttrY : parseFloat(el.getAttribute('y') || '0');
          el.setAttribute('x', String(Math.round((ox + dx) * 10) / 10));
          el.setAttribute('y', String(Math.round((oy + dy) * 10) / 10));
        } else if (tag === 'line') {
          const x1 = parseFloat(el.getAttribute('x1') || '0') + dx;
          const y1 = parseFloat(el.getAttribute('y1') || '0') + dy;
          const x2 = parseFloat(el.getAttribute('x2') || '0') + dx;
          const y2 = parseFloat(el.getAttribute('y2') || '0') + dy;
          el.setAttribute('x1', String(x1));
          el.setAttribute('y1', String(y1));
          el.setAttribute('x2', String(x2));
          el.setAttribute('y2', String(y2));
        } else if (tag === 'polygon' || tag === 'path') {
          // 累加 translate，保留已有 scale（否则 resize 后再拖动会丢失缩放）
          const cur = el.getAttribute('transform') || '';
          const tMatch = cur.match(/translate\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
          const sMatch = cur.match(/scale\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
          const tx = (tMatch ? parseFloat(tMatch[1]) : 0) + dx;
          const ty = (tMatch ? parseFloat(tMatch[2]) : 0) + dy;
          const sx = sMatch ? parseFloat(sMatch[1]) : 1;
          const sy = sMatch ? parseFloat(sMatch[2]) : 1;
          let t = 'translate(' + tx + ' ' + ty + ')';
          if (sMatch) t += ' scale(' + sx + ' ' + sy + ')';
          el.setAttribute('transform', t);
        }
      };

      const resizeElement = (el: SVGGraphicsElement, b: { x: number; y: number; w: number; h: number }, handle: string, dx: number, dy: number) => {
        const tag = el.tagName.toLowerCase();
        // 世界坐标（用于 polygon/path 反推 transform）
        let nx = b.x, ny = b.y, nw = b.w, nh = b.h;
        // 局部坐标（用于 rect/circle/ellipse 属性）
        const LB = ((b as any).__localBBox as { x: number; y: number; width: number; height: number } | undefined) || { x: b.x, y: b.y, width: b.w, height: b.h };
        let nxl = LB.x, nyl = LB.y, nwl = LB.width, nhl = LB.height;
        // 2026-10-15 修复：局部属性用局部位移（世界 dx / scale），否则拖手柄会爆炸
        const _rsm = (el.getAttribute('transform') || '').match(/scale\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
        const _rsx = _rsm ? parseFloat(_rsm[1]) : 1;
        const _rsy = _rsm ? parseFloat(_rsm[2]) : 1;
        const _dxL = dx / (_rsx || 1);
        const _dyL = dy / (_rsy || 1);
        if (handle.includes('w')) { nx = b.x + dx; nw = b.w - dx; nxl = LB.x + _dxL; nwl = LB.width - _dxL; }
        if (handle.includes('e')) { nw = b.w + dx; nwl = LB.width + _dxL; }
        if (handle.includes('n')) { ny = b.y + dy; nh = b.h - dy; nyl = LB.y + _dyL; nhl = LB.height - _dyL; }
        if (handle.includes('s')) { nh = b.h + dy; nhl = LB.height + _dyL; }
        // 允许负值（支持翻转过冲），只在接近 0 时保护
        // 2026-10-15 修复：局部 EPS 按 scale 换算，否则单位形状（1×1）会被死锁在 1，无法缩小
        const EPS_WORLD = 1;
        if (Math.abs(nw) < EPS_WORLD) nw = nw < 0 ? -EPS_WORLD : EPS_WORLD;
        if (Math.abs(nh) < EPS_WORLD) nh = nh < 0 ? -EPS_WORLD : EPS_WORLD;
        const EPS_LX = EPS_WORLD / Math.max(0.0001, Math.abs(_rsx));
        const EPS_LY = EPS_WORLD / Math.max(0.0001, Math.abs(_rsy));
        if (Math.abs(nwl) < EPS_LX) nwl = nwl < 0 ? -EPS_LX : EPS_LX;
        if (Math.abs(nhl) < EPS_LY) nhl = nhl < 0 ? -EPS_LY : EPS_LY;

        if (tag === 'rect') {
          // 用局部坐标改属性
          const rx = nwl < 0 ? nxl + nwl : nxl;
          const ry = nhl < 0 ? nyl + nhl : nyl;
          el.setAttribute('x', String(rx));
          el.setAttribute('y', String(ry));
          el.setAttribute('width', String(Math.abs(nwl)));
          el.setAttribute('height', String(Math.abs(nhl)));
        } else if (tag === 'circle') {
          if (Math.abs(nwl - nhl) > 1) {
            const svg = getSvg();
            if (!svg) return;
            const ell = document.createElementNS(ns, 'ellipse');
            for (const a of Array.from(el.attributes)) {
              if (a.name !== 'cx' && a.name !== 'cy' && a.name !== 'r') {
                ell.setAttribute(a.name, a.value);
              }
            }
            ell.setAttribute('cx', String(nxl + nwl / 2));
            ell.setAttribute('cy', String(nyl + nhl / 2));
            ell.setAttribute('rx', String(Math.abs(nwl) / 2));
            ell.setAttribute('ry', String(Math.abs(nhl) / 2));
            el.parentNode?.replaceChild(ell, el);
            selectedElRef.current = ell;
            drawOverlay(ell);
          } else {
            el.setAttribute('cx', String(nxl + nwl / 2));
            el.setAttribute('cy', String(nyl + nhl / 2));
            el.setAttribute('r', String(Math.abs(nwl) / 2));
          }
        } else if (tag === 'ellipse') {
          el.setAttribute('cx', String(nxl + nwl / 2));
          el.setAttribute('cy', String(nyl + nhl / 2));
          el.setAttribute('rx', String(Math.abs(nwl) / 2));
          el.setAttribute('ry', String(Math.abs(nhl) / 2));
        } else if (tag === 'line') {
          // line 只通过端点手柄拖拽，handle 是 p1 或 p2
          if (handle === 'p1') {
            el.setAttribute('x1', String(b.x + dx));
            el.setAttribute('y1', String(b.y + dy));
          } else if (handle === 'p2') {
            // p2 的原始位置
            const x2 = parseFloat(el.getAttribute('x2') || '0');
            const y2 = parseFloat(el.getAttribute('y2') || '0');
            const x1 = parseFloat(el.getAttribute('x1') || '0');
            const y1 = parseFloat(el.getAttribute('y1') || '0');
            el.setAttribute('x2', String(x2 + dx));
            el.setAttribute('y2', String(y2 + dy));
          }
        } else if (tag === 'text') {
          const origFs = (b as any).__origFontSize || parseFloat(el.getAttribute('font-size') || '28') || 28;
          const scaleFactor = b.h > 0 ? Math.max(0.25, Math.abs(nh) / b.h) : 1;
          const newFs = Math.max(8, Math.min(240, Math.round(origFs * scaleFactor)));
          el.setAttribute('font-size', String(newFs));
        } else if (tag === 'polygon' || tag === 'path') {
          // 用局部 bbox 反推 transform：新 scale = 世界目标宽 / 局部宽（允许负值 → 翻转）
          const L = (b as any).__localBBox as { x: number; y: number; width: number; height: number } | undefined;
          if (!L || L.width <= 0 || L.height <= 0) return;
          const sx = nw / L.width;
          const sy = nh / L.height;
          const tx = nx - L.x * sx;
          const ty = ny - L.y * sy;
          el.setAttribute('transform',
            'translate(' + tx + ' ' + ty + ') scale(' + sx + ' ' + sy + ')');
        }
      };

      const handleDown = (e: PointerEvent) => {
        if (toolRef.current !== 'select') return;
        const target = e.target as Element | null;
        if (!target) return;

        const handleAttr = target.getAttribute('data-handle');
        if (handleAttr && selectedElRef.current) {
          e.preventDefault();
          e.stopPropagation();
          const start = screenToSvg(e.clientX, e.clientY);
          if (!start) return;
          const selEl = selectedElRef.current;
          const isBezAnchor = !!(handleAttr && handleAttr.startsWith('anchor-'));
          const isBezCtrl = !!(handleAttr && handleAttr.startsWith('ctrl-'));
          if ((isBezAnchor || isBezCtrl) && selEl.getAttribute('data-bezier') === '1') {
            const b = parseBezier(selEl.getAttribute('d') || '');
            if (!b) return;
            (dragStartRef as any).current = {
              x: start.x, y: start.y,
              _mode: 'bezier-point',
              _handle: handleAttr,
              _origB: b,
            };
            isDrawingRef.current = true;
            return;
          }
          const isLineP = (handleAttr === 'p1' || handleAttr === 'p2') && selEl.tagName.toLowerCase() === 'line';
          if (isLineP) {
            const x1 = parseFloat(selEl.getAttribute('x1') || '0');
            const y1 = parseFloat(selEl.getAttribute('y1') || '0');
            const x2 = parseFloat(selEl.getAttribute('x2') || '0');
            const y2 = parseFloat(selEl.getAttribute('y2') || '0');
            (dragStartRef as any).current = {
              x: start.x, y: start.y,
              _mode: 'line-endpoint',
              _handle: handleAttr,
              _origP1: { x: x1, y: y1 },
              _origP2: { x: x2, y: y2 },
            };
          } else {
            const origBB = getWorldBBox(selEl);
            (origBB as any).__localBBox = selEl.getBBox();
            (origBB as any).__origFontSize = parseFloat(selEl.getAttribute('font-size') || '28') || 28;
            (dragStartRef as any).current = {
              x: start.x, y: start.y,
              _mode: handleAttr === 'rotate' ? 'rotate' : 'resize',
              _handle: handleAttr,
              _orig: origBB,
            };
          }
          isDrawingRef.current = true;
          return;
        }

        const el = target.closest('circle, ellipse, rect, line, polygon, path, text') as SVGGraphicsElement | null;
        // 没直接命中时：检测是否靠近某条 line 或 path（用屏幕像素距离）
        let lineHit: SVGGraphicsElement | null = null;
        if (!el) {
          const allShapes = getAllShapes();
          const svgEl = getSvg();
          if (!svgEl) return;
          let minDist = 20; // 屏幕像素（2026-10-15：12 → 20，提高选中容错）
          for (const s of allShapes) {
            const tag = s.tagName.toLowerCase();
            const ctm = (s as SVGGraphicsElement).getScreenCTM();
            if (!ctm) continue;
            if (tag === 'line') {
              const x1 = parseFloat(s.getAttribute('x1') || '0');
              const y1 = parseFloat(s.getAttribute('y1') || '0');
              const x2 = parseFloat(s.getAttribute('x2') || '0');
              const y2 = parseFloat(s.getAttribute('y2') || '0');
              const p1 = svgEl.createSVGPoint(); p1.x = x1; p1.y = y1;
              const sp1 = p1.matrixTransform(ctm);
              const p2 = svgEl.createSVGPoint(); p2.x = x2; p2.y = y2;
              const sp2 = p2.matrixTransform(ctm);
              const dx = sp2.x - sp1.x, dy = sp2.y - sp1.y;
              const len2 = dx * dx + dy * dy;
              let tt = len2 > 0 ? ((e.clientX - sp1.x) * dx + (e.clientY - sp1.y) * dy) / len2 : 0;
              if (tt < 0) tt = 0; if (tt > 1) tt = 1;
              const px = sp1.x + tt * dx, py = sp1.y + tt * dy;
              const d = Math.sqrt((e.clientX - px) ** 2 + (e.clientY - py) ** 2);
              if (d < minDist) { minDist = d; lineHit = s as SVGGraphicsElement; }
            } else if (tag === 'path') {
              const pathEl = s as SVGPathElement;
              let totalLen = 0;
              try { totalLen = pathEl.getTotalLength(); } catch { continue; }
              if (totalLen <= 0) continue;
              const steps = Math.min(200, Math.max(20, Math.floor(totalLen / 2)));
              for (let i = 0; i <= steps; i++) {
                let pt: DOMPoint;
                try { pt = pathEl.getPointAtLength((totalLen * i) / steps); } catch { continue; }
                const sp = svgEl.createSVGPoint(); sp.x = pt.x; sp.y = pt.y;
                const scr = sp.matrixTransform(ctm);
                const d = Math.sqrt((e.clientX - scr.x) ** 2 + (e.clientY - scr.y) ** 2);
                if (d < minDist) { minDist = d; lineHit = s as SVGGraphicsElement; }
              }
            }
          }
        }
        const finalEl = (el && el.id !== 'editor-canvas-bg' && el.id !== 'editor-grid-rect' ? el : null) || lineHit;
        if (finalEl && finalEl.tagName.toLowerCase() !== 'svg') {
          if (e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            const curList = selectedElsRef.current.filter((item) => item && item.isConnected);
            if (curList.includes(finalEl)) {
              const nextList = curList.filter((item) => item !== finalEl);
              selectedElsRef.current = nextList;
              selectedElRef.current = nextList[nextList.length - 1] || null;
            } else {
              const nextList = [...curList, finalEl];
              selectedElsRef.current = nextList;
              selectedElRef.current = finalEl;
            }
            drawOverlay(selectedElRef.current);
            onSelectionChangeRef.current?.();
            return;
          }

          const curList = selectedElsRef.current.filter((item) => item && item.isConnected);
          const isMultiGroupMove = curList.length > 1 && curList.includes(finalEl);
          if (!isMultiGroupMove) {
            selectedElsRef.current = [finalEl];
          }
          selectedElRef.current = finalEl;
          drawOverlay(finalEl);
          onSelectionChangeRef.current?.();

          // 单选 line 时只能通过端点手柄操作，多选包含 line 时可整体移动
          if (!isMultiGroupMove && finalEl.tagName.toLowerCase() === 'line') {
            e.stopPropagation();
            return;
          }

          const start = screenToSvg(e.clientX, e.clientY);
          if (!start) return;
          const isBezierEl = finalEl.getAttribute('data-bezier') === '1';
          const bez = isBezierEl ? parseBezier(finalEl.getAttribute('d') || '') : null;
          (dragStartRef as any).current = {
            x: start.x, y: start.y,
            _mode: 'move',
            _multiMove: isMultiGroupMove,
            _lastDx: 0,
            _lastDy: 0,
            _orig: getBBox(finalEl),
            _origB: bez,
          };
          isDrawingRef.current = true;
          e.stopPropagation();
          return;
        }

        // 点空白：若短时间立即拖拽则进入框选 (marquee)；若按住停顿 180ms 再拖动则进入平移画布 (pan)
        longPressStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
        const _c0 = containerRef.current;
        if (_c0) {
          const _sx = e.clientX;
          const _sy = e.clientY;
          longPressTimerRef.current = window.setTimeout(() => {
            const st0 = longPressStartRef.current;
            if (!st0 || st0.moved) { longPressTimerRef.current = null; return; }
            const c1 = containerRef.current;
            if (!c1) { longPressTimerRef.current = null; return; }
            (dragStartRef as any).current = {
              x: _sx,
              y: _sy,
              _mode: 'pan',
              _startScrollLeft: c1.scrollLeft,
              _startScrollTop: c1.scrollTop,
            };
            isDrawingRef.current = true;
            c1.style.cursor = 'grabbing';
            longPressTimerRef.current = null;
          }, 180);
        }
      };
      const handleMove = (e: PointerEvent) => {
        if (toolRef.current !== 'select') return;
        // 未进入拖拽态：若空白区按下后立即移动 > 5px（未满 180ms 长按），则取消 pan 定时器并进入框选模式 (marquee)
        if (!isDrawingRef.current) {
          if (longPressStartRef.current && longPressTimerRef.current !== null) {
            const st0 = longPressStartRef.current;
            const dist = Math.sqrt((e.clientX - st0.x) ** 2 + (e.clientY - st0.y) ** 2);
            if (dist > 5) {
              st0.moved = true;
              clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
              const startSvg = screenToSvg(st0.x, st0.y);
              if (startSvg) {
                (dragStartRef as any).current = {
                  x: startSvg.x,
                  y: startSvg.y,
                  _mode: 'marquee',
                };
                isDrawingRef.current = true;
              }
            }
          }
          if (!isDrawingRef.current) return;
        }
        const st = (dragStartRef as any).current;
        if (!st) return;
        const cur = screenToSvg(e.clientX, e.clientY);
        if (!cur) return;
        const dx = cur.x - st.x;
        const dy = cur.y - st.y;
        // 2026-11-08 修复：将世界坐标增量转为元素局部坐标增量，防止 transform 导致灵敏度异常
        let localDx = dx;
        let localDy = dy;
        const _selEl = selectedElRef.current;
        if (_selEl && _selEl.getAttribute('data-bezier') === '1') {
          const ctm = _selEl.getCTM();
          if (ctm) {
            // 正确计算位移向量：只应用逆矩阵的线性变换（缩放/旋转），忽略平移(e, f)
            const inv = ctm.inverse();
            localDx = dx * inv.a + dy * inv.c;
            localDy = dx * inv.b + dy * inv.d;
          }
        }
        if (longPressStartRef.current && longPressTimerRef.current !== null) {
          const st0 = longPressStartRef.current;
          const dist = Math.sqrt((e.clientX - st0.x) ** 2 + (e.clientY - st0.y) ** 2);
          if (dist > 5) {
            st0.moved = true;
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }
        if (st._mode === 'pan') {
          const c0 = containerRef.current;
          if (!c0) return;
          const dxScreen = e.clientX - st.x;
          const dyScreen = e.clientY - st.y;
          if (longPressStartRef.current) {
            const dist = Math.sqrt(dxScreen * dxScreen + dyScreen * dyScreen);
            if (dist > 3) longPressStartRef.current.moved = true;
          }
          c0.scrollLeft = (st as any)._startScrollLeft - dxScreen;
          c0.scrollTop = (st as any)._startScrollTop - dyScreen;
          return;
        }
        if (st._mode === 'marquee') {
          const svg = getSvg();
          if (!svg) return;
          let mq = svg.querySelector('#draw-marquee-rect') as SVGRectElement | null;
          if (!mq) {
            mq = document.createElementNS(ns, 'rect');
            mq.setAttribute('id', 'draw-marquee-rect');
            mq.setAttribute('fill', 'rgba(56, 189, 248, 0.12)');
            mq.setAttribute('stroke', '#38bdf8');
            mq.setAttribute('stroke-width', '1.5');
            mq.setAttribute('stroke-dasharray', '5 3');
            mq.setAttribute('pointer-events', 'none');
            svg.appendChild(mq);
          }
          const rx = Math.min(st.x, cur.x);
          const ry = Math.min(st.y, cur.y);
          const rw = Math.abs(cur.x - st.x);
          const rh = Math.abs(cur.y - st.y);
          mq.setAttribute('x', String(rx));
          mq.setAttribute('y', String(ry));
          mq.setAttribute('width', String(rw));
          mq.setAttribute('height', String(rh));
          st._curX = cur.x;
          st._curY = cur.y;
          return;
        }
        if (!selectedElRef.current) return;
        if (st._mode === 'move') {
          if (st._multiMove && selectedElsRef.current.length > 1) {
            const stepDx = dx - (st._lastDx || 0);
            const stepDy = dy - (st._lastDy || 0);
            st._lastDx = dx;
            st._lastDy = dy;
            selectedElsRef.current.forEach((item) => {
              if (item && item.isConnected) {
                offsetElementWorld(item, stepDx, stepDy);
              }
            });
            drawOverlay(selectedElRef.current);
            return;
          }
          const el = selectedElRef.current;
          if (st._origB && el.getAttribute('data-bezier') === '1') {
            // 贝塞尔曲线：直接改 d 里坐标（不用 transform，保证 overlay 跟随）
            const ob = st._origB;
            const nb: BezierData = {
              anchors: ob.anchors.map((a: any) => ({ x: a.x + localDx, y: a.y + localDy })),
              controls: ob.controls.map((arr: any) => arr.map((c: any) => ({ x: c.x + localDx, y: c.y + localDy }))),
            };
            el.setAttribute('d', buildBezierD(nb));
          } else {
            moveElement(el, st._orig, dx, dy);
          }
          drawOverlay(el);
        } else if (st._mode === 'bezier-point') {
          const el = selectedElRef.current;
          const ob = st._origB;
          const b: BezierData = {
            anchors: ob.anchors.map((a: any) => ({ x: a.x, y: a.y })),
            controls: ob.controls.map((arr: any) => arr.map((c: any) => ({ x: c.x, y: c.y }))),
          };
          const h: string = st._handle || '';
          if (h.startsWith('anchor-')) {
            const idx = parseInt(h.slice(7), 10);
            if (b.anchors[idx]) {
              b.anchors[idx].x += localDx;
              b.anchors[idx].y += localDy;
            }
          } else if (h.startsWith('ctrl-')) {
            const parts = h.split('-');
            const segIdx = parseInt(parts[1], 10);
            const j = parseInt(parts[2], 10);
            if (b.controls[segIdx] && b.controls[segIdx][j]) {
              b.controls[segIdx][j].x += localDx;
              b.controls[segIdx][j].y += localDy;
            }
          }
          el.setAttribute('d', buildBezierD(b));
          drawOverlay(el);
        } else if (st._mode === 'line-endpoint') {
          const el = selectedElRef.current;
          if (st._handle === 'p1') {
            el.setAttribute('x1', String(st._origP1.x + dx));
            el.setAttribute('y1', String(st._origP1.y + dy));
          } else if (st._handle === 'p2') {
            el.setAttribute('x2', String(st._origP2.x + dx));
            el.setAttribute('y2', String(st._origP2.y + dy));
          }
          drawOverlay(el);
        } else if (st._mode === 'rotate') {
          const el = selectedElRef.current;
          const b = st._orig;
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;
          const angle = (Math.atan2(cur.y - cy, cur.x - cx) * 180) / Math.PI + 90;
          const base = (el as any).__baseTransform || (el.getAttribute('transform') || '');
          (el as any).__baseTransform = base;
          el.setAttribute('transform', base + ' rotate(' + angle.toFixed(1) + ' ' + cx + ' ' + cy + ')');
        } else if (st._mode === 'resize') {
          resizeElement(selectedElRef.current, st._orig, st._handle, dx, dy);
          if (selectedElRef.current) drawOverlay(selectedElRef.current);
        }
      };

      const handleUp = () => {
        // 是否"空白区按下"（点形状会提前 return，不会走到这）
        const wasEmptyPress = longPressStartRef.current !== null;
        const wasDragged = !!(longPressStartRef.current && longPressStartRef.current.moved);
        const wasPanning = wasEmptyPress && wasDragged;
        if (longPressTimerRef.current !== null) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        longPressStartRef.current = null;
        const c0 = containerRef.current;
        if (c0) c0.style.cursor = toolRef.current === 'select' ? 'grab' : 'crosshair';

        const st = (dragStartRef as any).current;
        if (st && st._mode === 'marquee') {
          isDrawingRef.current = false;
          (dragStartRef as any).current = null;
          const svg = getSvg();
          if (svg) {
            const mq = svg.querySelector('#draw-marquee-rect');
            if (mq) mq.remove();
          }
          if (typeof st._curX === 'number' && typeof st._curY === 'number') {
            const rx1 = Math.min(st.x, st._curX);
            const ry1 = Math.min(st.y, st._curY);
            const rx2 = Math.max(st.x, st._curX);
            const ry2 = Math.max(st.y, st._curY);
            if (rx2 - rx1 > 3 || ry2 - ry1 > 3) {
              const all = getAllShapes().filter((s) => s.style.display !== 'none');
              const matched = all.filter((s) => {
                const wb = getElementWorldBox(s);
                return wb.x + wb.w >= rx1 && wb.x <= rx2 && wb.y + wb.h >= ry1 && wb.y <= ry2;
              });
              selectedElsRef.current = matched;
              selectedElRef.current = matched[matched.length - 1] || null;
              drawOverlay(selectedElRef.current);
              onSelectionChangeRef.current?.();
              return;
            }
          }
        }

        // 空白区短按（未拖动）→ 取消选中
        if (
          wasEmptyPress &&
          !wasPanning &&
          toolRef.current === 'select' &&
          (selectedElRef.current || selectedElsRef.current.length > 0)
        ) {
          selectedElRef.current = null;
          selectedElsRef.current = [];
          const svg = getSvg();
          if (svg) {
            const ov = svg.querySelector('#' + OVERLAY_ID);
            if (ov) ov.remove();
          }
          onSelectionChangeRef.current?.();
          return;
        }

        if (!isDrawingRef.current || toolRef.current !== 'select') return;
        isDrawingRef.current = false;
        (dragStartRef as any).current = null;
        if (st && st._mode === 'pan') {
          return;
        }
        if (st && st._mode) {
          onShapeModifiedRef.current?.();
        }
      };

      c.addEventListener('pointerdown', handleDown);
      document.addEventListener('pointermove', handleMove);
      document.addEventListener('pointerup', handleUp);
      return () => {
        c.removeEventListener('pointerdown', handleDown);
        document.removeEventListener('pointermove', handleMove);
        document.removeEventListener('pointerup', handleUp);
      };
    }, []);

    // ============ 双击文字编辑 / 双击曲线插入锚点（手动检测，绕过浏览器 dblclick 被 preventDefault 拦截） ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      let lastTime = 0;
      let lastX = 0, lastY = 0;
      const onPointerDown = (e: PointerEvent) => {
        if (toolRef.current !== 'select') return;
        const now = Date.now();
        const dt = now - lastTime;
        const dx = Math.abs(e.clientX - lastX);
        const dy = Math.abs(e.clientY - lastY);
        const isDouble = (dt < 500) && dx < 20 && dy < 20;
        lastTime = now; lastX = e.clientX; lastY = e.clientY;
        if (!isDouble) return;

        // 双击 <text> 元素：快速弹窗修改文字内容
        const target = e.target as Element | null;
        const textEl = target?.closest('text') as SVGTextElement | null;
        if (textEl) {
          e.preventDefault();
          e.stopPropagation();
          const curVal = textEl.textContent || '';
          const nextVal = window.prompt('编辑画布文字内容：', curVal);
          if (nextVal !== null && nextVal.trim() !== '') {
            textEl.textContent = nextVal;
            selectedElRef.current = textEl as unknown as SVGGraphicsElement;
            selectedElsRef.current = [textEl as unknown as SVGGraphicsElement];
            drawOverlayRef.current?.(textEl as unknown as SVGGraphicsElement);
            pushLayersRef.current();
            onSelectionChangeRef.current?.();
            onShapeModifiedRef.current?.();
          }
          return;
        }

        const pt = screenToSvg(e.clientX, e.clientY);
        if (!pt) return;
        const svg = getSvg();
        if (!svg) return;
        const curves = svg.querySelectorAll('[data-bezier="1"]');
        let bestEl: SVGGraphicsElement | null = null;
        let bestSeg = 0, bestT = 0.5, bestD = Infinity;
        curves.forEach((node) => {
          const el = node as SVGGraphicsElement;
          const b = parseBezier(el.getAttribute('d') || '');
          if (!b) return;
          // 曲线 d 是局部坐标，元素可能带 translate，先把鼠标坐标转成局部
          const tr = el.getAttribute('transform') || '';
          const tm = tr.match(/translate\(\s*([\d.eE+-]+)[,\s]+([\d.eE+-]+)\s*\)/);
          const ttx = tm ? parseFloat(tm[1]) : 0;
          const tty = tm ? parseFloat(tm[2]) : 0;
          const lpt = { x: pt.x - ttx, y: pt.y - tty };
          for (let i = 0; i < b.controls.length; i++) {
            const t = closestTOnSegment(b, i, lpt.x, lpt.y);
            const p0 = b.anchors[i];
            const c1 = b.controls[i][0];
            const c2 = b.controls[i][1];
            const p3 = b.anchors[i + 1];
            const mt = 1 - t;
            const x = mt*mt*mt*p0.x + 3*mt*mt*t*c1.x + 3*mt*t*t*c2.x + t*t*t*p3.x;
            const y = mt*mt*mt*p0.y + 3*mt*mt*t*c1.y + 3*mt*t*t*c2.y + t*t*t*p3.y;
            const d = (x - lpt.x) ** 2 + (y - lpt.y) ** 2;
            if (d < bestD) { bestD = d; bestSeg = i; bestT = t; bestEl = el; }
          }
        });
        console.log('[dbl] bestD', Math.round(bestD), 'bestEl?', !!bestEl);
        if (!bestEl || bestD > 2500) return;
        e.preventDefault();
        e.stopPropagation();
        const _bestEl = bestEl as SVGGraphicsElement;
        const nb = splitBezierAt(parseBezier(_bestEl.getAttribute('d') || '')!, bestSeg, bestT);
        _bestEl.setAttribute('d', buildBezierD(nb));
        selectedElRef.current = _bestEl;
        selectedElsRef.current = [_bestEl];
        drawOverlayRef.current?.(bestEl);
        onSelectionChangeRef.current?.();
        onShapeModifiedRef.current?.();
      };
      c.addEventListener('pointerdown', onPointerDown, true);
      return () => c.removeEventListener('pointerdown', onPointerDown, true);
    }, []);

    // ============ 键盘：Esc 取消选中，Delete/Backspace 删除选中 ============
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        // 焦点在 input/textarea 上时不处理
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        if (activeTag === 'input' || activeTag === 'textarea') return;
        if (toolRef.current !== 'select') return;

        if (e.key === 'Escape') {
          if (!selectedElRef.current && selectedElsRef.current.length === 0) return;
          e.preventDefault();
          selectedElRef.current = null;
          selectedElsRef.current = [];
          const svg = getSvg();
          if (svg) {
            const ov = svg.querySelector('#' + OVERLAY_ID);
            if (ov) ov.remove();
          }
          onSelectionChangeRef.current?.();
          return;
        }

        if (e.key === 'Delete' || e.key === 'Backspace') {
          const targets =
            selectedElsRef.current.length > 0
              ? selectedElsRef.current.slice()
              : selectedElRef.current
                ? [selectedElRef.current]
                : [];
          if (targets.length === 0) return;
          e.preventDefault();
          targets.forEach((el) => {
            try {
              el.remove();
            } catch {
              /* ignore */
            }
          });
          selectedElRef.current = null;
          selectedElsRef.current = [];
          const svg = getSvg();
          if (svg) {
            const ov = svg.querySelector('#' + OVERLAY_ID);
            if (ov) ov.remove();
          }
          onShapeModifiedRef.current?.();
          onSelectionChangeRef.current?.();
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    // ============ 滚轮缩放画布 ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      const onWheel = (e: WheelEvent) => {
        // 2026-10-12 缩放：改 SVG width/height 属性（viewBox 不变）
        // 只响应 Ctrl/Cmd + 滚轮（触控板 pinch 也是 ctrlKey=true）
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const svg = getSvg();
        if (!svg) return;
        const dw0 = parseFloat(svg.getAttribute('data-canvas-w') || '') || CANVAS_W;
        const dh0 = parseFloat(svg.getAttribute('data-canvas-h') || '') || CANVAS_H;
        const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
        let newZoom = zoomRef.current * factor;
        if (newZoom < 0.1) newZoom = 0.1;
        if (newZoom > 5) newZoom = 5;
        if (Math.abs(newZoom - zoomRef.current) < 0.001) return;
        zoomRef.current = newZoom;
        svg.setAttribute('width', String(Math.round(dw0 * newZoom)));
        svg.setAttribute('height', String(Math.round(dh0 * newZoom)));
      };
      c.addEventListener('wheel', onWheel, { passive: false });
      return () => c.removeEventListener('wheel', onWheel);
    }, []);

    const toolLabel = (): string => {
      switch (tool) {
        case 'select': return '选择模式 · 点选/框选/Shift多选，拖动移动，支持顶部对齐与分布';
        case 'circle': return '拖动鼠标画圆';
        case 'rect': return '拖动鼠标画矩形';
        case 'line': return '拖动鼠标画线';
        case 'polygon': return '拖动鼠标画六边形';
        case 'pencil': return '按住鼠标自由绘制';
        case 'text': return '文字工具 · 在画布任意位置点击添加文字，右侧面板或双击修改内容与字号';
        // 【修复 2026-10-12 根因】之前没有 'shape' case → 返回 '' 空字符串
        // → 顶部提示行高度变化 → 画布整体上移 → 坐标偏移
        case 'shape': return '拖动鼠标绘制形状';
        default: return '拖动鼠标绘制';
      }
    };

    return (
      <div className="glass-card p-4 flex flex-col">
        {/* 【修复 2026-10-12】固定高度 h-5（20px），文字变化不影响布局 */}
        <div className="flex items-center justify-between mb-3 h-5">
          <h3 className="text-sm font-medium text-white/80">画布</h3>
          <p className="text-xs text-white/40 truncate max-w-[500px]">{toolLabel()}</p>
        </div>
        <div
          ref={containerRef}
          className="h-[calc(100vh-220px)] min-h-[600px] rounded-xl bg-[#0a0a0a] border border-white/10 overflow-auto p-4"
          style={{
            // 【修复 2026-10-12 v4】用 inline-block + text-align:center 居中
            // 原因：margin:auto 会让 SVG 在超出容器时也被居中，
            //       左边界被推到容器外，滚动条到不了 → "看不到左边"
            // 方案：SVG 改 inline-block，容器 text-align:center
            //       未放大时居中；放大超出时自然从左边界开始，左右都能滚到
            display: 'block',
            textAlign: 'center',
            cursor: tool === 'select' ? 'grab' : 'url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+PGxpbmUgeDE9IjEwIiB5MT0iMCIgeDI9IjEwIiB5Mj0iMjAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMSIvPjxsaW5lIHgxPSIwIiB5MT0iMTAiIHgyPSIyMCIgeTI9IjEwIiBzdHJva2U9ImJsYWNrIiBzdHJva2Utd2lkdGg9IjEiLz48L3N2Zz4=") 10 10, crosshair',
          }}
        />
      </div>
    );
  }
);
