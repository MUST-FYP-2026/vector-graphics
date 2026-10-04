/**
 * SVG → PNG 栅格化工具。
 *
 * 原理：把 SVG 字符串塞进 Blob URL，交给浏览器的 <img> 渲染，
 * 再用 Canvas 把渲染结果绘制到像素缓冲区，最后导出 PNG。
 * 这是"矢量→栅格"转换的核心步骤。
 */

export interface PngExportOptions {
  /** 目标宽度（像素） */
  width: number;
  /** 目标高度（像素） */
  height: number;
  /** 分辨率倍数，1 / 2 / 4，默认 1 */
  scale?: number;
  /** 背景色，默认 'transparent'（保留透明度） */
  background?: string;
}

/**
 * 把 SVG 字符串转换为 PNG Blob。
 *
 * @param svgString SVG 的完整字符串（含 <svg> 标签）
 * @param options 导出选项
 * @returns PNG 文件的 Blob
 */
export async function svgToPng(
  svgString: string,
  options: PngExportOptions
): Promise<Blob> {
  const { width, height, scale = 1, background = 'transparent' } = options;

  const outW = Math.round(width * scale);
  const outH = Math.round(height * scale);

  if (outW <= 0 || outH <= 0) {
    throw new Error('导出尺寸无效');
  }

  // 确保 SVG 带 xmlns（没有的话浏览器不渲染）
  const normalized = ensureSvgNamespace(svgString);

  // 生成 Blob URL 供 <img> 加载
  const blob = new Blob([normalized], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  try {
    const img = await loadImage(url);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('浏览器不支持 Canvas 2D');
    }

    // 可选背景填充
    if (background !== 'transparent') {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.drawImage(img, 0, 0, outW, outH);

    return await canvasToBlob(canvas, 'image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * 直接触发浏览器下载。
 */
export async function svgToPngAndDownload(
  svgString: string,
  filename: string,
  options: PngExportOptions
): Promise<void> {
  const blob = await svgToPng(svgString, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ==================== 内部工具 ====================

/** 确保 SVG 根标签有 xmlns 属性 */
function ensureSvgNamespace(svg: string): string {
  if (/<svg[^>]*\sxmlns=/.test(svg)) return svg;
  return svg.replace(/<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
}

/** 异步加载图片 */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG 加载失败，可能是内容格式错误'));
    img.src = url;
  });
}

/** Canvas → Blob */
function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('PNG 生成失败'));
          return;
        }
        resolve(blob);
      },
      type,
      1.0
    );
  });
}