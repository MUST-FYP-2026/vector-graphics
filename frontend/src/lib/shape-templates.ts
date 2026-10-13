/**
 * 形状模板库。
 *
 * 所有坐标严格在 [0, w] × [0, h] 范围内，留 5%~10% 边距。
 *
 * 分类：线条 / 矩形 / 圆形类 / 多边形类 / 形状 / 符号 / 箭头 / 星标 / 标注
 */

export type ShapeCategory = {
  name: string;
  shapes: ShapeDef[];
};

export type ShapeDef = {
  key: string;
  label: string;
  generate: (w: number, h: number) => { tag: string; attrs: Record<string, string> };
};

function polygonPath(cx: number, cy: number, r: number, sides: number, rotation = -Math.PI / 2): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + (2 * Math.PI * i) / sides;
    pts.push((cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2));
  }
  return pts.join(' ');
}

function starPath(cx: number, cy: number, rOuter: number, rInner: number, points: number, rotation = -Math.PI / 2): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rotation + (Math.PI * i) / points;
    pts.push((cx + r * Math.cos(a)).toFixed(2) + ',' + (cy + r * Math.sin(a)).toFixed(2));
  }
  return pts.join(' ');
}

export const SHAPE_CATEGORIES: ShapeCategory[] = [
  // ============ 线条 ============
  {
    name: '线条',
    shapes: [
      {
        key: 'line-h',
        label: '水平线',
        generate: (w, h) => ({ tag: 'line', attrs: { x1: String(w * 0.1), y1: String(h / 2), x2: String(w * 0.9), y2: String(h / 2) } }),
      },
      {
        key: 'line-v',
        label: '垂直线',
        generate: (w, h) => ({ tag: 'line', attrs: { x1: String(w / 2), y1: String(h * 0.1), x2: String(w / 2), y2: String(h * 0.9) } }),
      },
      {
        key: 'line-diag',
        label: '斜线',
        generate: (w, h) => ({ tag: 'line', attrs: { x1: String(w * 0.15), y1: String(h * 0.15), x2: String(w * 0.85), y2: String(h * 0.85) } }),
      },
      {
        key: 'curve',
        label: '曲线',
        generate: (w, h) => {
          // 一条 S 形贝塞尔曲线，可被"曲线编辑"改造弯曲
          const d = `M ${w * 0.1} ${h * 0.75} C ${w * 0.35} ${h * 0.15} ${w * 0.65} ${h * 0.85} ${w * 0.9} ${h * 0.25}`;
          return { tag: 'path', attrs: { d } };
        },
      },
    ],
  },
  // ============ 矩形 ============
  {
    name: '矩形',
    shapes: [
      {
        key: 'rect',
        label: '矩形',
        generate: (w, h) => ({ tag: 'rect', attrs: { x: String(w * 0.1), y: String(h * 0.1), width: String(w * 0.8), height: String(h * 0.8) } }),
      },
      {
        key: 'rect-rounded',
        label: '圆角矩形',
        generate: (w, h) => ({ tag: 'rect', attrs: { x: String(w * 0.1), y: String(h * 0.1), width: String(w * 0.8), height: String(h * 0.8), rx: String(Math.min(w, h) * 0.18) } }),
      },
    ],
  },
  // ============ 圆形类 ============
  {
    name: '圆形类',
    shapes: [
      {
        key: 'circle',
        label: '圆',
        generate: (w, h) => ({ tag: 'circle', attrs: { cx: String(w / 2), cy: String(h / 2), r: String(Math.min(w, h) * 0.45) } }),
      },
      {
        key: 'ellipse',
        label: '椭圆',
        generate: (w, h) => ({ tag: 'ellipse', attrs: { cx: String(w / 2), cy: String(h / 2), rx: String(w * 0.45), ry: String(h * 0.4) } }),
      },
    ],
  },
  // ============ 多边形类 ============
  {
    name: '多边形类',
    shapes: [
      {
        key: 'triangle',
        label: '三角形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: `${w / 2},${h * 0.1} ${w * 0.9},${h * 0.9} ${w * 0.1},${h * 0.9}` } }),
      },
      {
        key: 'diamond',
        label: '菱形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: `${w / 2},${h * 0.1} ${w * 0.9},${h / 2} ${w / 2},${h * 0.9} ${w * 0.1},${h / 2}` } }),
      },
      {
        key: 'pentagon',
        label: '五边形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: polygonPath(w / 2, h / 2, Math.min(w, h) * 0.45, 5) } }),
      },
      {
        key: 'hexagon',
        label: '六边形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: polygonPath(w / 2, h / 2, Math.min(w, h) * 0.45, 6) } }),
      },
      {
        key: 'octagon',
        label: '八边形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: polygonPath(w / 2, h / 2, Math.min(w, h) * 0.45, 8, -Math.PI / 2 + Math.PI / 8) } }),
      },
      {
        key: 'trapezoid',
        label: '梯形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: `${w * 0.2},${h * 0.85} ${w * 0.8},${h * 0.85} ${w * 0.65},${h * 0.15} ${w * 0.35},${h * 0.15}` } }),
      },
      {
        key: 'parallelogram',
        label: '平行四边形',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: `${w * 0.25},${h * 0.85} ${w * 0.85},${h * 0.85} ${w * 0.75},${h * 0.15} ${w * 0.15},${h * 0.15}` } }),
      },
    ],
  },
  // ============ 形状 ============
  {
    name: '形状',
    shapes: [
      {
        key: 'heart',
        label: '心形',
        generate: (w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const rx = w * 0.42;
          const ry = h * 0.4;
          const d = `M ${cx} ${cy + ry} C ${cx - rx * 1.3} ${cy + ry * 0.3} ${cx - rx * 1.3} ${cy - ry * 0.85} ${cx} ${cy - ry * 0.35} C ${cx + rx * 1.3} ${cy - ry * 0.85} ${cx + rx * 1.3} ${cy + ry * 0.3} ${cx} ${cy + ry} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'moon',
        label: '月牙',
        generate: (w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const r = Math.min(w, h) * 0.42;
          const d = `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${r * 1.3} ${r * 1.3} 0 0 1 ${cx} ${cy - r} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'cloud',
        label: '云朵',
        generate: (w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const rx = w * 0.4;
          const ry = h * 0.28;
          const d = `M ${cx - rx * 0.6} ${cy + ry} ` +
                    `A ${rx * 0.5} ${ry * 0.9} 0 0 1 ${cx - rx * 0.6} ${cy - ry * 0.3} ` +
                    `A ${rx * 0.55} ${ry * 0.9} 0 0 1 ${cx + rx * 0.1} ${cy - ry * 0.8} ` +
                    `A ${rx * 0.5} ${ry * 0.9} 0 0 1 ${cx + rx * 0.7} ${cy - ry * 0.3} ` +
                    `A ${rx * 0.4} ${ry * 0.85} 0 0 1 ${cx + rx * 0.6} ${cy + ry} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
    ],
  },
  // ============ 符号 ============
  {
    name: '符号',
    shapes: [
      {
        key: 'cross',
        label: '十字',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: `${w * 0.34},${h * 0.08} ${w * 0.66},${h * 0.08} ${w * 0.66},${h * 0.34} ${w * 0.92},${h * 0.34} ${w * 0.92},${h * 0.66} ${w * 0.66},${h * 0.66} ${w * 0.66},${h * 0.92} ${w * 0.34},${h * 0.92} ${w * 0.34},${h * 0.66} ${w * 0.08},${h * 0.66} ${w * 0.08},${h * 0.34} ${w * 0.34},${h * 0.34}` } }),
      },
      {
        key: 'lightning',
        label: '闪电',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: `${w * 0.55},${h * 0.08} ${w * 0.25},${h * 0.52} ${w * 0.45},${h * 0.52} ${w * 0.38},${h * 0.92} ${w * 0.75},${h * 0.42} ${w * 0.52},${h * 0.42}` } }),
      },
      {
        key: 'map-pin',
        label: '定位',
        generate: (w, h) => {
          const cx = w / 2;
          const r = Math.min(w, h) * 0.28;
          const cyT = h * 0.42;
          const tipY = h * 0.9;
          const d = `M ${cx} ${tipY} C ${cx - r * 1.4} ${h * 0.58} ${cx - r * 1.2} ${cyT - r} ${cx} ${cyT - r} C ${cx + r * 1.2} ${cyT - r} ${cx + r * 1.4} ${h * 0.58} ${cx} ${tipY} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
    ],
  },
  // ============ 箭头 ============
  {
    name: '箭头',
    shapes: [
      {
        key: 'arrow-right',
        label: '右箭头',
        generate: (w, h) => {
          const d = `M ${w * 0.1} ${h * 0.35} L ${w * 0.6} ${h * 0.35} L ${w * 0.6} ${h * 0.15} L ${w * 0.9} ${h * 0.5} L ${w * 0.6} ${h * 0.85} L ${w * 0.6} ${h * 0.65} L ${w * 0.1} ${h * 0.65} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'arrow-left',
        label: '左箭头',
        generate: (w, h) => {
          const d = `M ${w * 0.9} ${h * 0.35} L ${w * 0.4} ${h * 0.35} L ${w * 0.4} ${h * 0.15} L ${w * 0.1} ${h * 0.5} L ${w * 0.4} ${h * 0.85} L ${w * 0.4} ${h * 0.65} L ${w * 0.9} ${h * 0.65} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'arrow-up',
        label: '上箭头',
        generate: (w, h) => {
          const d = `M ${w * 0.35} ${h * 0.9} L ${w * 0.35} ${h * 0.4} L ${w * 0.15} ${h * 0.4} L ${w * 0.5} ${h * 0.1} L ${w * 0.85} ${h * 0.4} L ${w * 0.65} ${h * 0.4} L ${w * 0.65} ${h * 0.9} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'arrow-down',
        label: '下箭头',
        generate: (w, h) => {
          const d = `M ${w * 0.35} ${h * 0.1} L ${w * 0.35} ${h * 0.6} L ${w * 0.15} ${h * 0.6} L ${w * 0.5} ${h * 0.9} L ${w * 0.85} ${h * 0.6} L ${w * 0.65} ${h * 0.6} L ${w * 0.65} ${h * 0.1} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'arrow-double',
        label: '双向箭头',
        generate: (w, h) => {
          const d = `M ${w * 0.1} ${h / 2} L ${w * 0.3} ${h * 0.2} L ${w * 0.3} ${h * 0.4} L ${w * 0.7} ${h * 0.4} L ${w * 0.7} ${h * 0.2} L ${w * 0.9} ${h / 2} L ${w * 0.7} ${h * 0.8} L ${w * 0.7} ${h * 0.6} L ${w * 0.3} ${h * 0.6} L ${w * 0.3} ${h * 0.8} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
    ],
  },
  // ============ 星标 ============
  {
    name: '星标',
    shapes: [
      {
        key: 'star-4',
        label: '四角星',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: starPath(w / 2, h / 2, Math.min(w, h) * 0.45, Math.min(w, h) * 0.12, 4) } }),
      },
      {
        key: 'star-5',
        label: '五角星',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: starPath(w / 2, h / 2, Math.min(w, h) * 0.45, Math.min(w, h) * 0.19, 5) } }),
      },
      {
        key: 'star-6',
        label: '六角星',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: starPath(w / 2, h / 2, Math.min(w, h) * 0.45, Math.min(w, h) * 0.22, 6) } }),
      },
      {
        key: 'star-8',
        label: '八角星',
        generate: (w, h) => ({ tag: 'polygon', attrs: { points: starPath(w / 2, h / 2, Math.min(w, h) * 0.45, Math.min(w, h) * 0.26, 8) } }),
      },
    ],
  },
  // ============ 标注 ============
  {
    name: '标注',
    shapes: [
      {
        key: 'speech-rect',
        label: '矩形气泡',
        generate: (w, h) => {
          const d = `M ${w * 0.1} ${h * 0.1} L ${w * 0.9} ${h * 0.1} L ${w * 0.9} ${h * 0.65} L ${w * 0.4} ${h * 0.65} L ${w * 0.28} ${h * 0.9} L ${w * 0.32} ${h * 0.65} L ${w * 0.1} ${h * 0.65} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'speech-round',
        label: '圆角气泡',
        generate: (w, h) => {
          const rx = w * 0.08;
          const d = `M ${w * 0.1 + rx} ${h * 0.1} L ${w * 0.9 - rx} ${h * 0.1} Q ${w * 0.9} ${h * 0.1} ${w * 0.9} ${h * 0.1 + rx} L ${w * 0.9} ${h * 0.65 - rx} Q ${w * 0.9} ${h * 0.65} ${w * 0.9 - rx} ${h * 0.65} L ${w * 0.4} ${h * 0.65} L ${w * 0.28} ${h * 0.9} L ${w * 0.32} ${h * 0.65} L ${w * 0.1 + rx} ${h * 0.65} Q ${w * 0.1} ${h * 0.65} ${w * 0.1} ${h * 0.65 - rx} L ${w * 0.1} ${h * 0.1 + rx} Q ${w * 0.1} ${h * 0.1} ${w * 0.1 + rx} ${h * 0.1} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
      {
        key: 'speech-cloud',
        label: '云朵气泡',
        generate: (w, h) => {
          const cx = w / 2;
          const cy = h * 0.4;
          const rx = w * 0.4;
          const ry = h * 0.25;
          const d = `M ${cx - rx * 0.6} ${cy + ry} ` +
                    `A ${rx * 0.5} ${ry * 0.9} 0 0 1 ${cx - rx * 0.6} ${cy - ry * 0.3} ` +
                    `A ${rx * 0.55} ${ry * 0.9} 0 0 1 ${cx + rx * 0.1} ${cy - ry * 0.8} ` +
                    `A ${rx * 0.5} ${ry * 0.9} 0 0 1 ${cx + rx * 0.7} ${cy - ry * 0.3} ` +
                    `A ${rx * 0.4} ${ry * 0.85} 0 0 1 ${cx + rx * 0.6} ${cy + ry} ` +
                    `L ${w * 0.4} ${cy + ry} L ${w * 0.28} ${h * 0.9} L ${w * 0.32} ${cy + ry} Z`;
          return { tag: 'path', attrs: { d } };
        },
      },
    ],
  },
];

export function getAllShapes(): ShapeDef[] {
  return SHAPE_CATEGORIES.flatMap((c) => c.shapes);
}

export function findShape(key: string): ShapeDef | undefined {
  return getAllShapes().find((s) => s.key === key);
}