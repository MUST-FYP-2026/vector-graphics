'use client';

/**
 * SVG 绘制画布。
 * 工具：select / pencil / circle / ellipse / rect / line / polygon / text
 * 选择模式下支持：移动、拖 8 个手柄拉伸（圆→椭圆自动转换）
 */

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export const CANVAS_W = 800;
export const CANVAS_H = 600;

export type DrawTool =
  | 'select'
  | 'circle'
  | 'rect'
  | 'line'
  | 'polygon'
  | 'pencil'
  | 'text';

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
};

export type DrawCanvasHandle = {
  getSvg: () => string | null;
  clear: () => void;
  deleteSelected: () => void;
  /** 按索引选中 */
  selectById: (id: number) => void;
  /** 按索引删除 */
  deleteById: (id: number) => void;
  /** 按索引切换显隐 */
  setVisibleById: (id: number, visible: boolean) => void;
  /** 读取选中元素的样式 */
  getSelectedStyle: () => { fill: string; stroke: string; strokeWidth: number } | null;
  /** 改填充色 */
  setSelectedFill: (color: string) => void;
  /** 改描边色 */
  setSelectedStroke: (color: string) => void;
  /** 改线宽 */
  setSelectedStrokeWidth: (w: number) => void;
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
};

interface Props {
  initialSvg: string;
  tool: DrawTool;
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
  strokeWidth: 2,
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
  el.setAttribute('pointer-events', 'visible');
}

export const DrawCanvas = forwardRef<DrawCanvasHandle, Props>(
  function DrawCanvas({ initialSvg, tool, onShapeAdded, onShapeModified, onLayersChange, onSelectionChange, onCanvasClick }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    /** 当前缩放倍率（滚轮控制） */
    const zoomRef = useRef(1);
    const dragStartRef = useRef<{ x: number; y: number } | null>(null);
    const isDrawingRef = useRef(false);
    const pencilPointsRef = useRef<{ x: number; y: number }[]>([]);
    const selectedElRef = useRef<SVGGraphicsElement | null>(null);

    const toolRef = useRef<DrawTool>(tool);
    toolRef.current = tool;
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
        } else if (child.id !== PREVIEW_ID && child.id !== OVERLAY_ID) {
          result.push(child as SVGGraphicsElement);
        }
      });
      return result;
    };

    const pushLayers = () => {
      const shapes = getAllShapes();
      const list = shapes.map((el, i) => {
        const tag = el.tagName.toLowerCase();
        let label = tag + ' #' + (i + 1);
        if (tag === 'text') {
          const t = (el.textContent || '').slice(0, 10);
          label = 'text: ' + t;
        }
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
      const existing = Array.from(svg.children).find((el) => el.tagName.toLowerCase() === 'g' && el.getAttribute('data-layer-id'));
      if (!existing) {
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

    const screenToSvg = (clientX: number, clientY: number) => {
      const svg = getSvg();
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      const vb = svg.getAttribute('viewBox');
      let vbX = 0, vbY = 0, vbW = CANVAS_W, vbH = CANVAS_H;
      if (vb) {
        const parts = vb.trim().split(/[\s,]+/).map(Number);
        if (parts.length === 4) { vbX = parts[0]; vbY = parts[1]; vbW = parts[2]; vbH = parts[3]; }
      }
      const scale = Math.min(rect.width / vbW, rect.height / vbH);
      const offsetX = (rect.width - vbW * scale) / 2;
      const offsetY = (rect.height - vbH * scale) / 2;
      return {
        x: vbX + (clientX - rect.left - offsetX) / scale,
        y: vbY + (clientY - rect.top - offsetY) / scale,
      };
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
      svg.style.maxWidth = '100%';
      svg.style.maxHeight = '100%';
      svg.style.overflow = 'hidden';
      svg.style.overflow = 'hidden';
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
        return clone.outerHTML;
      },
      clear: () => {
        const c = containerRef.current;
        if (c) c.innerHTML = '';
      },
      deleteSelected: () => {
        const el = selectedElRef.current;
        if (!el) return;
        el.remove();
        selectedElRef.current = null;
        const svg = getSvg();
        if (svg) {
          const ov = svg.querySelector('#' + OVERLAY_ID);
          if (ov) ov.remove();
        }
        onShapeModifiedRef.current?.();
      },
      selectById: (id: number) => {
        const svg = getSvg();
        if (!svg) return;
        const children = getAllShapes();
        const el = children[id] as SVGGraphicsElement | undefined;
        if (!el) return;
        selectedElRef.current = el;
        // 触发 overlay 重绘：派发一次自定义事件给选择模式的 useEffect
        // 简单做法：直接在当前 DOM 上画 overlay
        const ns = 'http://www.w3.org/2000/svg';
        const oldOv = svg.querySelector('#' + OVERLAY_ID);
        if (oldOv) oldOv.remove();
        try {
          const b = el.getBBox();
          if (b.width > 0 && b.height > 0) {
            const ov = document.createElementNS(ns, 'g');
            ov.setAttribute('id', OVERLAY_ID);
            ov.setAttribute('pointer-events', 'none');
            const frame = document.createElementNS(ns, 'rect');
            frame.setAttribute('x', String(b.x));
            frame.setAttribute('y', String(b.y));
            frame.setAttribute('width', String(b.width));
            frame.setAttribute('height', String(b.height));
            frame.setAttribute('fill', 'none');
            frame.setAttribute('stroke', '#f9cf00');
            frame.setAttribute('stroke-width', '1');
            frame.setAttribute('stroke-dasharray', '4 3');
            ov.appendChild(frame);
            const hs = 8;
            const handles: [string, number, number][] = [
              ['nw', b.x, b.y],
              ['n', b.x + b.width / 2, b.y],
              ['ne', b.x + b.width, b.y],
              ['e', b.x + b.width, b.y + b.height / 2],
              ['se', b.x + b.width, b.y + b.height],
              ['s', b.x + b.width / 2, b.y + b.height],
              ['sw', b.x, b.y + b.height],
              ['w', b.x, b.y + b.height / 2],
            ];
            for (const [name, hx, hy] of handles) {
              const r = document.createElementNS(ns, 'rect');
              r.setAttribute('x', String(hx - hs / 2));
              r.setAttribute('y', String(hy - hs / 2));
              r.setAttribute('width', String(hs));
              r.setAttribute('height', String(hs));
              r.setAttribute('fill', '#ffffff');
              r.setAttribute('stroke', '#f9cf00');
              r.setAttribute('stroke-width', '1.5');
              r.setAttribute('data-handle', name);
              r.setAttribute('pointer-events', 'auto');
              ov.appendChild(r);
            }
            svg.appendChild(ov);
          }
        } catch { /* ignore */ }
      },
      deleteById: (id: number) => {
        const svg = getSvg();
        if (!svg) return;
        const children = getAllShapes();
        const el = children[id];
        if (el) {
          el.remove();
          if (selectedElRef.current === el) {
            selectedElRef.current = null;
          }
          onShapeModifiedRef.current?.();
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
      getSelectedStyle: () => {
        const el = selectedElRef.current;
        if (!el) return null;
        return {
          fill: el.getAttribute('fill') || 'none',
          stroke: el.getAttribute('stroke') || '#333333',
          strokeWidth: parseFloat(el.getAttribute('stroke-width') || '2'),
        };
      },
      setSelectedFill: (color: string) => {
        const el = selectedElRef.current;
        if (!el) return;
        el.setAttribute('fill', color);
        onShapeModifiedRef.current?.();
      },
      setSelectedStroke: (color: string) => {
        const el = selectedElRef.current;
        if (!el) return;
        el.setAttribute('stroke', color);
        onShapeModifiedRef.current?.();
      },
      setSelectedStrokeWidth: (w: number) => {
        const el = selectedElRef.current;
        if (!el) return;
        el.setAttribute('stroke-width', String(w));
        onShapeModifiedRef.current?.();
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
        const next = el.nextElementSibling;
        if (next) parent.insertBefore(next, el);
        onShapeModifiedRef.current?.();
      },
      lowerSelected: () => {
        const el = selectedElRef.current;
        if (!el) return;
        const parent = el.parentNode;
        if (!parent) return;
        const prev = el.previousElementSibling;
        if (prev) parent.insertBefore(el, prev);
        onShapeModifiedRef.current?.();
      },
    }), []);

    // ============ 绘制事件 ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      const ns = 'http://www.w3.org/2000/svg';

      const createPreview = (tag: string, start: { x: number; y: number }) => {
        const svg = getSvg();
        if (!svg) return null;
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

      const updatePreview = (el: Element, start: { x: number; y: number }, cur: { x: number; y: number }) => {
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
        if (t === 'select') return;
        const start = screenToSvg(e.clientX, e.clientY);
        if (!start) return;

        if (t === 'text') {
          // 用 HTML input 代替 prompt
          const pt = start;
          const input = document.createElement('input');
          input.type = 'text';
          input.placeholder = '输入文字，回车确认';
          input.style.position = 'absolute';
          input.style.left = e.clientX + 'px';
          input.style.top = e.clientY + 'px';
          input.style.padding = '4px 8px';
          input.style.fontSize = '14px';
          input.style.border = '1px solid #f9cf00';
          input.style.borderRadius = '4px';
          input.style.zIndex = '9999';
          input.style.background = 'white';
          input.style.color = '#333';
          document.body.appendChild(input);
          input.focus();

          const commit = () => {
            const text = input.value.trim();
            input.remove();
            if (text) {
              const svg = getSvg();
              if (svg) {
                const ns = 'http://www.w3.org/2000/svg';
                const el = document.createElementNS(ns, 'text');
                el.setAttribute('x', String(pt.x));
                el.setAttribute('y', String(pt.y));
                el.setAttribute('fill', '#333333');
                el.setAttribute('font-size', '24');
                el.setAttribute('font-family', 'sans-serif');
                el.setAttribute('pointer-events', 'visible');
                el.textContent = text;
                const layer = getCurrentLayerG();
                (layer || svg).appendChild(el);
                onShapeAddedRef.current({ tag: 'text', x: pt.x, y: pt.y });
              }
            }
          };

          input.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
            if (ev.key === 'Escape') { ev.preventDefault(); input.remove(); }
          });
          input.addEventListener('blur', () => {
            setTimeout(() => { if (input.parentNode) commit(); }, 100);
          });
          return;
        }
        if (!start) return;
        e.preventDefault();
        e.stopPropagation();
        isDrawingRef.current = true;
        dragStartRef.current = start;

        if (t === 'pencil') {
          pencilPointsRef.current = [start];
          createPreview('path', start);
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
          }
        }

        if (preview) preview.remove();
        if (shape) {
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

      const getBBox = (el: SVGGraphicsElement) => {
        try {
          const b = el.getBBox();
          return { x: b.x, y: b.y, w: b.width, h: b.height };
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

      const drawOverlay = (el: SVGGraphicsElement) => {
        const svg = getSvg();
        if (!svg) return;
        removeOverlay();
        const b = getBBox(el);
        if (b.w <= 0 || b.h <= 0) return;

        const ov = document.createElementNS(ns, 'g');
        ov.setAttribute('id', OVERLAY_ID);
        ov.setAttribute('pointer-events', 'none');

        const frame = document.createElementNS(ns, 'rect');
        frame.setAttribute('x', String(b.x));
        frame.setAttribute('y', String(b.y));
        frame.setAttribute('width', String(b.w));
        frame.setAttribute('height', String(b.h));
        frame.setAttribute('fill', 'none');
        frame.setAttribute('stroke', '#f9cf00');
        frame.setAttribute('stroke-width', '1');
        frame.setAttribute('stroke-dasharray', '4 3');
        ov.appendChild(frame);

        const hs = 8;
        const handles: [string, number, number][] = [
          ['nw', b.x, b.y],
          ['n', b.x + b.w / 2, b.y],
          ['ne', b.x + b.w, b.y],
          ['e', b.x + b.w, b.y + b.h / 2],
          ['se', b.x + b.w, b.y + b.h],
          ['s', b.x + b.w / 2, b.y + b.h],
          ['sw', b.x, b.y + b.h],
          ['w', b.x, b.y + b.h / 2],
        ];
        for (const [name, hx, hy] of handles) {
          const r = document.createElementNS(ns, 'rect');
          r.setAttribute('x', String(hx - hs / 2));
          r.setAttribute('y', String(hy - hs / 2));
          r.setAttribute('width', String(hs));
          r.setAttribute('height', String(hs));
          r.setAttribute('fill', '#ffffff');
          r.setAttribute('stroke', '#f9cf00');
          r.setAttribute('stroke-width', '1.5');
          r.setAttribute('data-handle', name);
          r.setAttribute('pointer-events', 'auto');
          r.style.cursor =
            (name === 'n' || name === 's') ? 'ns-resize' :
            (name === 'e' || name === 'w') ? 'ew-resize' :
            (name === 'nw' || name === 'se') ? 'nwse-resize' : 'nesw-resize';
          ov.appendChild(r);
        }

        // 旋转手柄
        const rotY = b.y - 30;
        const rotLine = document.createElementNS(ns, 'line');
        rotLine.setAttribute('x1', String(b.x + b.w / 2));
        rotLine.setAttribute('y1', String(b.y));
        rotLine.setAttribute('x2', String(b.x + b.w / 2));
        rotLine.setAttribute('y2', String(rotY));
        rotLine.setAttribute('stroke', '#f9cf00');
        rotLine.setAttribute('stroke-width', '1');
        ov.appendChild(rotLine);
        const rotHandle = document.createElementNS(ns, 'circle');
        rotHandle.setAttribute('cx', String(b.x + b.w / 2));
        rotHandle.setAttribute('cy', String(rotY));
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

      const moveElement = (el: SVGGraphicsElement, b: { x: number; y: number; w: number; h: number }, dx: number, dy: number) => {
        const tag = el.tagName.toLowerCase();
        if (tag === 'circle' || tag === 'ellipse') {
          el.setAttribute('cx', String(b.x + b.w / 2 + dx));
          el.setAttribute('cy', String(b.y + b.h / 2 + dy));
        } else if (tag === 'rect') {
          el.setAttribute('x', String(b.x + dx));
          el.setAttribute('y', String(b.y + dy));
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
          el.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')');
        } else if (tag === 'text') {
          el.setAttribute('x', String(b.x + dx));
          el.setAttribute('y', String(b.y + dy));
        }
      };

      const resizeElement = (el: SVGGraphicsElement, b: { x: number; y: number; w: number; h: number }, handle: string, dx: number, dy: number) => {
        const tag = el.tagName.toLowerCase();
        let nx = b.x, ny = b.y, nw = b.w, nh = b.h;
        if (handle.includes('w')) { nx = b.x + dx; nw = b.w - dx; }
        if (handle.includes('e')) { nw = b.w + dx; }
        if (handle.includes('n')) { ny = b.y + dy; nh = b.h - dy; }
        if (handle.includes('s')) { nh = b.h + dy; }
        if (nw < 2) nw = 2;
        if (nh < 2) nh = 2;

        if (tag === 'rect') {
          el.setAttribute('x', String(nx));
          el.setAttribute('y', String(ny));
          el.setAttribute('width', String(nw));
          el.setAttribute('height', String(nh));
        } else if (tag === 'circle') {
          if (Math.abs(nw - nh) > 1) {
            const svg = getSvg();
            if (!svg) return;
            const ell = document.createElementNS(ns, 'ellipse');
            for (const a of Array.from(el.attributes)) {
              if (a.name !== 'cx' && a.name !== 'cy' && a.name !== 'r') {
                ell.setAttribute(a.name, a.value);
              }
            }
            ell.setAttribute('cx', String(nx + nw / 2));
            ell.setAttribute('cy', String(ny + nh / 2));
            ell.setAttribute('rx', String(nw / 2));
            ell.setAttribute('ry', String(nh / 2));
            el.parentNode?.replaceChild(ell, el);
            selectedElRef.current = ell;
            drawOverlay(ell);
          } else {
            const r = nw / 2;
            el.setAttribute('cx', String(nx + r));
            el.setAttribute('cy', String(ny + r));
            el.setAttribute('r', String(r));
          }
        } else if (tag === 'ellipse') {
          el.setAttribute('cx', String(nx + nw / 2));
          el.setAttribute('cy', String(ny + nh / 2));
          el.setAttribute('rx', String(nw / 2));
          el.setAttribute('ry', String(nh / 2));
        } else if (tag === 'line') {
          const x1 = parseFloat(el.getAttribute('x1') || '0');
          const y1 = parseFloat(el.getAttribute('y1') || '0');
          const x2 = parseFloat(el.getAttribute('x2') || '0');
          const y2 = parseFloat(el.getAttribute('y2') || '0');
          const sx = nw / b.w;
          const sy = nh / b.h;
          el.setAttribute('x1', String(nx + (x1 - b.x) * sx));
          el.setAttribute('y1', String(ny + (y1 - b.y) * sy));
          el.setAttribute('x2', String(nx + (x2 - b.x) * sx));
          el.setAttribute('y2', String(ny + (y2 - b.y) * sy));
        } else if (tag === 'polygon' || tag === 'path') {
          const sx = nw / b.w;
          const sy = nh / b.h;
          el.setAttribute('transform',
            'translate(' + nx + ' ' + ny + ') scale(' + sx + ' ' + sy + ') translate(' + (-b.x) + ' ' + (-b.y) + ')');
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
          (dragStartRef as any).current = {
            x: start.x, y: start.y,
          _mode: handleAttr === 'rotate' ? 'rotate' : 'resize',
            _handle: handleAttr,
            _orig: getBBox(selectedElRef.current),
          };
          isDrawingRef.current = true;
          return;
        }

        const el = target.closest('circle, ellipse, rect, line, polygon, path, text') as SVGGraphicsElement | null;
        // 没直接命中时：检测是否靠近某条 line
        let lineHit: SVGGraphicsElement | null = null;
        if (!el) {
          const pt = screenToSvg(e.clientX, e.clientY);
          if (pt) {
            const allShapes = getAllShapes();
            let minDist = 12;
            for (const s of allShapes) {
              if (s.tagName.toLowerCase() !== 'line') continue;
              const x1 = parseFloat(s.getAttribute('x1') || '0');
              const y1 = parseFloat(s.getAttribute('y1') || '0');
              const x2 = parseFloat(s.getAttribute('x2') || '0');
              const y2 = parseFloat(s.getAttribute('y2') || '0');
              const dx = x2 - x1, dy = y2 - y1;
              const len2 = dx * dx + dy * dy;
              let t = len2 > 0 ? ((pt.x - x1) * dx + (pt.y - y1) * dy) / len2 : 0;
              if (t < 0) t = 0; if (t > 1) t = 1;
              const px = x1 + t * dx, py = y1 + t * dy;
              const d = Math.sqrt((pt.x - px) ** 2 + (pt.y - py) ** 2);
              if (d < minDist) { minDist = d; lineHit = s; }
            }
          }
        }
        const finalEl = el || lineHit;
        if (finalEl && finalEl.tagName.toLowerCase() !== 'svg') {
          selectedElRef.current = finalEl;
          drawOverlay(finalEl);
          onSelectionChangeRef.current?.();

          // line 只能通过手柄操作，不能拖本体
          if (finalEl.tagName.toLowerCase() === 'line') {
            e.stopPropagation();
            return;
          }

          const start = screenToSvg(e.clientX, e.clientY);
          if (!start) return;
          (dragStartRef as any).current = {
            x: start.x, y: start.y,
            _mode: 'move',
            _orig: getBBox(finalEl),
          };
          isDrawingRef.current = true;
          e.stopPropagation();
          return;
        }


      };
      const handleMove = (e: PointerEvent) => {
        if (!isDrawingRef.current || toolRef.current !== 'select') return;
        const st = (dragStartRef as any).current;
        if (!st || !selectedElRef.current) return;
        const cur = screenToSvg(e.clientX, e.clientY);
        if (!cur) return;
        const dx = cur.x - st.x;
        const dy = cur.y - st.y;
        if (st._mode === 'move') {
          moveElement(selectedElRef.current, st._orig, dx, dy);
          drawOverlay(selectedElRef.current);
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
        if (!isDrawingRef.current || toolRef.current !== 'select') return;
        const st = (dragStartRef as any).current;
        isDrawingRef.current = false;
        (dragStartRef as any).current = null;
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

    // ============ Delete 键删除选中 ============
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        if (toolRef.current !== 'select') return;
        if (e.key !== 'Delete' && e.key !== 'Backspace') return;
        const el = selectedElRef.current;
        if (!el) return;
        e.preventDefault();
        el.remove();
        selectedElRef.current = null;
        const svg = getSvg();
        if (svg) {
          const ov = svg.querySelector('#' + OVERLAY_ID);
          if (ov) ov.remove();
        }
        onShapeModifiedRef.current?.();
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    // ============ 滚轮缩放画布 ============
    useEffect(() => {
      const c = containerRef.current;
      if (!c) return;
      const onWheel = (e: WheelEvent) => {
        const svg = getSvg();
        if (!svg) return;
        e.preventDefault();
        const vb = svg.getAttribute('viewBox');
        if (!vb) return;
        const parts = vb.trim().split(/[\s,]+/).map(Number);
        if (parts.length !== 4) return;
        const vbX = parts[0], vbY = parts[1], vbW = parts[2], vbH = parts[3];
        const rect = svg.getBoundingClientRect();
        const sc = Math.min(rect.width / vbW, rect.height / vbH);
        const offsetX = (rect.width - vbW * sc) / 2;
        const offsetY = (rect.height - vbH * sc) / 2;
        const mx = vbX + (e.clientX - rect.left - offsetX) / sc;
        const my = vbY + (e.clientY - rect.top - offsetY) / sc;
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        let newZoom = zoomRef.current * factor;
        if (newZoom < 0.2) newZoom = 0.2;
        if (newZoom > 10) newZoom = 10;
        if (Math.abs(newZoom - zoomRef.current) < 0.001) return;
        const k = zoomRef.current / newZoom;
        const nvbX = mx - (mx - vbX) * k;
        const nvbY = my - (my - vbY) * k;
        const nvbW = vbW * k;
        const nvbH = vbH * k;
        svg.setAttribute('viewBox', nvbX + ' ' + nvbY + ' ' + nvbW + ' ' + nvbH);
        zoomRef.current = newZoom;
        // 让 CSS 网格跟着缩放（视觉上网格间距不变）
        c.style.backgroundSize = (20 * newZoom) + 'px ' + (20 * newZoom) + 'px';
        // 让 CSS 网格跟着缩放（视觉上网格间距不变）
        c.style.backgroundSize = (20 * newZoom) + 'px ' + (20 * newZoom) + 'px';
      };
      c.addEventListener('wheel', onWheel, { passive: false });
      return () => c.removeEventListener('wheel', onWheel);
    }, []);

    const toolLabel = (): string => {
      switch (tool) {
        case 'select': return '选择模式 · 点元素后拖动本体移动，拖 8 个手柄改尺寸';
        case 'circle': return '拖动鼠标画圆';
        case 'rect': return '拖动鼠标画矩形';
        case 'line': return '拖动鼠标画线';
        case 'polygon': return '拖动鼠标画六边形';
        case 'pencil': return '按住鼠标自由绘制';
        case 'text': return '点击画布输入文字（暂未实现）';
        default: return '';
      }
    };

    return (
      <div className="glass-card p-4 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-white/80">画布</h3>
          <p className="text-xs text-white/40">{toolLabel()}</p>
        </div>
        <div
          ref={containerRef}
          className="h-[calc(100vh-220px)] min-h-[600px] rounded-xl bg-[#f5f5f5] border border-white/10 overflow-hidden"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: tool === 'select' ? 'default' : 'url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+PGxpbmUgeDE9IjEwIiB5MT0iMCIgeDI9IjEwIiB5Mj0iMjAiIHN0cm9rZT0iYmxhY2siIHN0cm9rZS13aWR0aD0iMSIvPjxsaW5lIHgxPSIwIiB5MT0iMTAiIHgyPSIyMCIgeTI9IjEwIiBzdHJva2U9ImJsYWNrIiBzdHJva2Utd2lkdGg9IjEiLz48L3N2Zz4=") 10 10, crosshair',
            backgroundImage:
              'linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
      </div>
    );
  }
);
