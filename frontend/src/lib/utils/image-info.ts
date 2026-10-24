/**
 * 读取位图信息：尺寸、宽高比、颜色数（采样）。
 *
 * 颜色数采样策略：把图片画到 120×120 的 canvas 上，
 * 遍历像素去重统计唯一 RGB。大图不用全量扫描，10ms 内完成。
 */

export interface ImageInfo {
  /** 原始像素宽 */
  width: number;
  /** 原始像素高 */
  height: number;
  /** 采样后的唯一颜色数（上限 14400） */
  colorCount: number;
  /** 宽高比（如 "16:9"） */
  aspectRatio: string;
  /** 文件字节数 */
  fileSize: number;
  /** 格式后缀大写（PNG / JPG / WEBP / SVG） */
  format: string;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function calcAspectRatio(w: number, h: number): string {
  if (!w || !h) return '—';
  const g = gcd(w, h);
  const rw = w / g;
  const rh = h / g;
  const common: Record<string, string> = {
    '16:9': '16:9', '9:16': '9:16',
    '4:3': '4:3', '3:4': '3:4',
    '3:2': '3:2', '2:3': '2:3',
    '1:1': '1:1', '21:9': '21:9',
  };
  const key = `${rw}:${rh}`;
  if (common[key]) return key;
  return (w / h).toFixed(2) + ' : 1';
}

/**
 * 从 File 读取位图信息。
 *
 * @param file 用户上传的图片文件
 * @returns 尺寸、宽高比、颜色数、字节数、格式
 * @throws 图片加载失败时抛 Error
 */
export async function readImageInfo(file: File): Promise<ImageInfo> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('图片加载失败'));
      el.src = url;
    });

    const colorCount = await countColors(img);
    const ext = (file.name.split('.').pop() || '').toUpperCase();

    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      colorCount,
      aspectRatio: calcAspectRatio(img.naturalWidth, img.naturalHeight),
      fileSize: file.size,
      format: ext,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 采样统计颜色数：画到 120×120 后遍历像素去重 */
async function countColors(img: HTMLImageElement): Promise<number> {
  const SIZE = 120;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 0;
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const set = new Set<string>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    set.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  return set.size;
}