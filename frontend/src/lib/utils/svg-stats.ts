/**
 * 读取 SVG 统计信息：尺寸、路径数、节点数、颜色数、文件大小。
 *
 * 实现方式：fetch 拿到 SVG 文本 → DOMParser 解析 → 遍历元素统计。
 * 大 SVG（> 10MB）解析会占用主线程数百毫秒，调用方应异步调用并显示"计算中"。
 */

export interface SvgStats {
  /** SVG 宽度（px），从 width 或 viewBox 取 */
  width: number | null;
  /** SVG 高度（px），从 height 或 viewBox 取 */
  height: number | null;
  /** <path> 元素数量 */
  pathCount: number;
  /** 全部元素节点数（含 <svg> 根） */
  nodeCount: number;
  /** 唯一颜色数（fill / stroke 去重，排除 none / url() / transparent） */
  colorCount: number;
  /** 文件字节数 */
  fileSize: number;
  /** 出现频率最高的前 64 种颜色（十六进制或 rgb 字符串） */
  colors: string[];
}

/**
 * 加载并统计 SVG。
 *
 * @param url SVG 的完整访问地址
 * @returns 尺寸、路径数、节点数、颜色数、字节数
 * @throws fetch 失败或解析失败时抛 Error
 */
export async function readSvgStats(url: string): Promise<SvgStats> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`加载 SVG 失败 (${res.status})`);
  const blob = await res.blob();
  const text = await blob.text();

  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== 'svg') {
    throw new Error('不是有效的 SVG');
  }

  // 尺寸：优先 width/height，缺失时用 viewBox 的后两位
  let width = parseFloat(root.getAttribute('width') || '') || null;
  let height = parseFloat(root.getAttribute('height') || '') || null;
  if (!width || !height) {
    const vb = root.getAttribute('viewBox');
    if (vb) {
      const parts = vb.split(/[\s,]+/).map(Number);
      if (parts.length === 4) {
        width = width || parts[2];
        height = height || parts[3];
      }
    }
  }

  const all = root.querySelectorAll('*');
  const nodeCount = all.length;
  const pathCount = root.querySelectorAll('path').length;

  const colorCounts = new Map<string, number>();
  const collect = (v: string | null) => {
    if (!v) return;
    const s = v.trim().toLowerCase();
    if (!s || s === 'none' || s === 'transparent' || s === 'currentcolor') return;
    if (s.startsWith('url(')) return;
    if (s.startsWith('rgba') && s.endsWith(', 0)')) return;
    colorCounts.set(s, (colorCounts.get(s) || 0) + 1);
  };

  collect(root.getAttribute('fill'));
  collect(root.getAttribute('stroke'));
  all.forEach((el) => {
    collect(el.getAttribute('fill'));
    collect(el.getAttribute('stroke'));
    const style = el.getAttribute('style');
    if (style) {
      const m1 = style.match(/fill\s*:\s*([^;]+)/i);
      const m2 = style.match(/stroke\s*:\s*([^;]+)/i);
      if (m1) collect(m1[1]);
      if (m2) collect(m2[1]);
    }
  });

  const sortedColors = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map((e) => e[0])
    .slice(0, 64);

  return {
    width,
    height,
    pathCount,
    nodeCount,
    colorCount: colorCounts.size,
    fileSize: blob.size,
    colors: sortedColors,
  };
}

/**
 * 快速统计 SVG 内容（基于正则，同步，适合大文件）。
 *
 * 用途：面板需要即时展示 path / 节点 / 颜色数，而 `readSvgStats` 需要 fetch + DOMParser，
 * 50MB 的 SVG 会阻塞主线程数百毫秒。这里用正则做近似统计，几十 MB 也只需几毫秒。
 *
 * 精度说明：
 * - pathCount / nodeCount 精度接近 100%
 * - colorCount 只统计 fill="..." / stroke="..." 属性形式，style="fill:..." 内联样式不统计
 *
 * @param content SVG 文本
 * @returns 路径数 / 节点数 / 颜色数
 */
export function quickSvgStats(content: string): {
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  colors: string[];
} {
  const pathCount = (content.match(/<path[\s>]/gi) || []).length;
  const nodeCount = (content.match(/<[a-zA-Z][a-zA-Z0-9]*[\s>\/]/g) || []).length;

  const colorCounts = new Map<string, number>();
  const colorRegex = /(?:fill|stroke)\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = colorRegex.exec(content))) {
    const c = m[1].trim().toLowerCase();
    if (!c) continue;
    if (c === 'none' || c === 'transparent' || c === 'currentcolor') continue;
    if (c.startsWith('url(')) continue;
    colorCounts.set(c, (colorCounts.get(c) || 0) + 1);
  }

  const sortedColors = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map((e) => e[0])
    .slice(0, 64);

  return { pathCount, nodeCount, colorCount: colorCounts.size, colors: sortedColors };
}