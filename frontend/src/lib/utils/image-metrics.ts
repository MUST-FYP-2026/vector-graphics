/**
 * 浏览器端图像与 SVG 渲染质量量化评估工具（PSNR / SSIM / MAE / RMSE / 误差热力图）。
 * 适用于：
 * 1. 原图 (Raster) vs 矢量化结果 (SVG) 保真度评估
 * 2. VTracer vs SuperSVG 多引擎横向对比
 * 3. SVG 压缩优化前后视觉无损度校验
 */

export interface ImageQualityMetrics {
  psnr: number;          // 峰值信噪比 (dB)，完全一致返回 99.99
  ssim: number;          // 结构相似度 (0 ~ 1)
  mae: number;           // 平均绝对像素误差 (0 ~ 255)
  rmse: number;          // 均方根误差 (0 ~ 255)
  matchRate: number;     // 像素容差 (<10/255) 匹配率 (0 ~ 100%)
  width: number;
  height: number;
  heatmapDataUrl: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法加载对比图像'));
    img.src = src;
  });
}

function svgTextToObjectUrl(svgText: string): string {
  const cleaned = svgText.includes('xmlns=')
    ? svgText
    : svgText.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const blob = new Blob([cleaned], { type: 'image/svg+xml;charset=utf-8' });
  return URL.createObjectURL(blob);
}

/**
 * 将 URL 或原始 SVG 文本统一光栅化到指定尺寸 Canvas 并提取 RGBA ImageData。
 */
export async function rasterizeToImageData(
  source: { url?: string; svgText?: string },
  targetWidth: number,
  targetHeight: number,
  bgColor = '#ffffff'
): Promise<{ imageData: ImageData; dataUrl: string }> {
  let objUrl: string | null = null;
  let src = source.url || '';
  if (source.svgText) {
    objUrl = svgTextToObjectUrl(source.svgText);
    src = objUrl;
  }
  if (!src) {
    throw new Error('缺少图像源');
  }

  try {
    const img = await loadImage(src);
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('无法初始化 2D Canvas');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    return {
      imageData: ctx.getImageData(0, 0, targetWidth, targetHeight),
      dataUrl: canvas.toDataURL('image/png'),
    };
  } finally {
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

/**
 * 探测源图像自然宽高，并缩放到基准评测分辨率（默认最长边 512px 以平衡速度与精度）。
 */
export async function resolveBenchmarkDimensions(
  source: { url?: string; svgText?: string },
  maxSide = 512
): Promise<{ width: number; height: number }> {
  let objUrl: string | null = null;
  let src = source.url || '';
  if (source.svgText) {
    objUrl = svgTextToObjectUrl(source.svgText);
    src = objUrl;
  }
  try {
    const img = await loadImage(src);
    const natW = img.naturalWidth || 512;
    const natH = img.naturalHeight || 512;
    const scale = Math.min(1, maxSide / Math.max(natW, natH));
    return {
      width: Math.max(32, Math.round(natW * scale)),
      height: Math.max(32, Math.round(natH * scale)),
    };
  } catch {
    return { width: 512, height: 512 };
  } finally {
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

/**
 * Turbo-inspired 蓝 -> 青 -> 绿 -> 黄 -> 红误差热力图色带映射（t ∈ [0, 1]）。
 */
function errorColorRamp(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.25) {
    const k = c / 0.25;
    return [14, Math.round(28 + k * 145), Math.round(68 + k * 155)];
  }
  if (c < 0.5) {
    const k = (c - 0.25) / 0.25;
    return [Math.round(14 + k * 34), Math.round(173 + k * 55), Math.round(223 - k * 105)];
  }
  if (c < 0.75) {
    const k = (c - 0.5) / 0.25;
    return [Math.round(48 + k * 204), Math.round(228 - k * 18), Math.round(118 - k * 96)];
  }
  const k = (c - 0.75) / 0.25;
  return [252, Math.round(210 - k * 168), Math.round(22 + k * 26)];
}

/**
 * 计算两幅同尺寸图像的 PSNR、8x8 窗口 SSIM、MAE、RMSE、像素匹配率及误差热力图。
 */
export function computeImageMetrics(
  ref: ImageData,
  target: ImageData,
  heatmapGain = 3.0
): ImageQualityMetrics {
  const { width, height } = ref;
  const totalPixels = width * height;
  const a = ref.data;
  const b = target.data;

  let sumSq = 0;
  let sumAbs = 0;
  let matchedPixels = 0;

  const lumaA = new Float32Array(totalPixels);
  const lumaB = new Float32Array(totalPixels);

  const heatCanvas = document.createElement('canvas');
  heatCanvas.width = width;
  heatCanvas.height = height;
  const heatCtx = heatCanvas.getContext('2d');
  const heatImg = heatCtx ? heatCtx.createImageData(width, height) : null;
  const hd = heatImg?.data;

  for (let i = 0, p = 0; p < totalPixels; i += 4, p++) {
    const dr = Math.abs(a[i] - b[i]);
    const dg = Math.abs(a[i + 1] - b[i + 1]);
    const db = Math.abs(a[i + 2] - b[i + 2]);

    sumSq += dr * dr + dg * dg + db * db;
    const meanDiff = (dr + dg + db) / 3;
    sumAbs += meanDiff;
    if (meanDiff < 10) matchedPixels++;

    // ITU-R BT.601 亮度分量，用于 SSIM
    lumaA[p] = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
    lumaB[p] = 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];

    if (hd) {
      const normErr = Math.min(1, (meanDiff / 255) * heatmapGain);
      const [hr, hg, hb] = errorColorRamp(normErr);
      hd[i] = hr;
      hd[i + 1] = hg;
      hd[i + 2] = hb;
      hd[i + 3] = 255;
    }
  }

  const mse = sumSq / (totalPixels * 3);
  const rmse = Math.sqrt(mse);
  const mae = sumAbs / totalPixels;
  const psnr = mse <= 1e-9 ? 99.99 : Math.min(99.99, 10 * Math.log10((255 * 255) / mse));
  const matchRate = (matchedPixels / totalPixels) * 100;

  // 8x8 分块 SSIM（Wang et al. 2004）
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  const blockSize = 8;
  let ssimSum = 0;
  let blockCount = 0;

  for (let by = 0; by + blockSize <= height; by += blockSize) {
    for (let bx = 0; bx + blockSize <= width; bx += blockSize) {
      let meanA = 0;
      let meanB = 0;
      const n = blockSize * blockSize;

      for (let dy = 0; dy < blockSize; dy++) {
        const rowOffset = (by + dy) * width + bx;
        for (let dx = 0; dx < blockSize; dx++) {
          meanA += lumaA[rowOffset + dx];
          meanB += lumaB[rowOffset + dx];
        }
      }
      meanA /= n;
      meanB /= n;

      let varA = 0;
      let varB = 0;
      let covAB = 0;
      for (let dy = 0; dy < blockSize; dy++) {
        const rowOffset = (by + dy) * width + bx;
        for (let dx = 0; dx < blockSize; dx++) {
          const da = lumaA[rowOffset + dx] - meanA;
          const db = lumaB[rowOffset + dx] - meanB;
          varA += da * da;
          varB += db * db;
          covAB += da * db;
        }
      }
      varA /= n - 1;
      varB /= n - 1;
      covAB /= n - 1;

      const num = (2 * meanA * meanB + C1) * (2 * covAB + C2);
      const den = (meanA * meanA + meanB * meanB + C1) * (varA + varB + C2);
      ssimSum += den > 0 ? num / den : 1;
      blockCount++;
    }
  }

  const ssim = blockCount > 0 ? Math.max(0, Math.min(1, ssimSum / blockCount)) : 1;

  let heatmapDataUrl = '';
  if (heatCtx && heatImg) {
    heatCtx.putImageData(heatImg, 0, 0);
    heatmapDataUrl = heatCanvas.toDataURL('image/png');
  }

  return {
    psnr: Number(psnr.toFixed(2)),
    ssim: Number(ssim.toFixed(4)),
    mae: Number(mae.toFixed(2)),
    rmse: Number(rmse.toFixed(2)),
    matchRate: Number(matchRate.toFixed(2)),
    width,
    height,
    heatmapDataUrl,
  };
}

/**
 * 一步式对比两个图像/SVG 源。
 */
export async function evaluatePairQuality(
  refSource: { url?: string; svgText?: string },
  targetSource: { url?: string; svgText?: string },
  opts: { maxSide?: number; heatmapGain?: number; bgColor?: string } = {}
): Promise<ImageQualityMetrics & { refPreviewUrl: string; targetPreviewUrl: string }> {
  const { maxSide = 512, heatmapGain = 3.0, bgColor = '#ffffff' } = opts;
  const dims = await resolveBenchmarkDimensions(refSource, maxSide);
  const [refRes, targetRes] = await Promise.all([
    rasterizeToImageData(refSource, dims.width, dims.height, bgColor),
    rasterizeToImageData(targetSource, dims.width, dims.height, bgColor),
  ]);
  const metrics = computeImageMetrics(refRes.imageData, targetRes.imageData, heatmapGain);
  return {
    ...metrics,
    refPreviewUrl: refRes.dataUrl,
    targetPreviewUrl: targetRes.dataUrl,
  };
}
