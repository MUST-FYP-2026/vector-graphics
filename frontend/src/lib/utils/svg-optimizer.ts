export interface ClientOptimizeOptions {
  precision: number;
  removeCommentsAndMetadata: boolean;
  shortenColors: boolean;
  removeDefaultAttrs: boolean;
  removeEmptyContainers: boolean;
  pruneTinyPaths: boolean;
  tinyPathMinLen: number;
  minifyWhitespace: boolean;
}

export interface SvgMetricsSummary {
  bytes: number;
  pathCount: number;
  nodeCount: number;
  colorCount: number;
}

export interface ClientOptimizeResult {
  optimizedSvg: string;
  original: SvgMetricsSummary;
  optimized: SvgMetricsSummary;
  savedBytes: number;
  reductionPercent: number;
  appliedRules: string[];
}

export const OPTIMIZE_PRESETS: Record<'safe' | 'balanced' | 'aggressive', { label: string; desc: string; options: ClientOptimizeOptions }> = {
  safe: {
    label: '无损安全',
    desc: '保留 3 位浮点精度，仅清理元数据、冗余属性与空白，视觉 100% 一致',
    options: {
      precision: 3,
      removeCommentsAndMetadata: true,
      shortenColors: true,
      removeDefaultAttrs: true,
      removeEmptyContainers: true,
      pruneTinyPaths: false,
      tinyPathMinLen: 12,
      minifyWhitespace: true,
    },
  },
  balanced: {
    label: '均衡推荐',
    desc: '2 位浮点精度 + 颜色压缩 + 清理零碎空容器，通常瘦身 30%~55%',
    options: {
      precision: 2,
      removeCommentsAndMetadata: true,
      shortenColors: true,
      removeDefaultAttrs: true,
      removeEmptyContainers: true,
      pruneTinyPaths: false,
      tinyPathMinLen: 14,
      minifyWhitespace: true,
    },
  },
  aggressive: {
    label: '极限瘦身',
    desc: '1 位坐标精度 + 裁剪超短噪点碎路径，专门治理 VTracer 大体积 SVG',
    options: {
      precision: 1,
      removeCommentsAndMetadata: true,
      shortenColors: true,
      removeDefaultAttrs: true,
      removeEmptyContainers: true,
      pruneTinyPaths: true,
      tinyPathMinLen: 18,
      minifyWhitespace: true,
    },
  },
};

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function analyzeSvgText(svg: string): SvgMetricsSummary {
  if (!svg) {
    return { bytes: 0, pathCount: 0, nodeCount: 0, colorCount: 0 };
  }
  const bytes = utf8ByteLength(svg);
  const pathCount = (svg.match(/<path[\s>]/gi) || []).length;
  const nodeCount = (svg.match(/<[a-zA-Z][a-zA-Z0-9-]*[\s>/]/g) || []).length;
  const colorMatches = svg.matchAll(/(?:fill|stroke)\s*=\s*["']([^"']+)["']/gi);
  const colors = new Set<string>();
  for (const m of colorMatches) {
    const val = (m[1] || '').trim().toLowerCase();
    if (!val || val === 'none' || val === 'transparent' || val === 'currentcolor' || val.startsWith('url(')) {
      continue;
    }
    colors.add(val);
  }
  return { bytes, pathCount, nodeCount, colorCount: colors.size };
}

function roundDecimalStr(numStr: string, precision: number): string {
  const n = Number(numStr);
  if (!Number.isFinite(n)) return numStr;
  const fixed = Number(n.toFixed(precision));
  if (Object.is(fixed, -0) || fixed === 0) return '0';
  const s = String(fixed);
  if (s.startsWith('0.')) return s.slice(1);
  if (s.startsWith('-0.')) return `-${s.slice(2)}`;
  return s;
}

/**
 * 纯前端实时 SVG 压缩优化引擎（< 20ms 响应滑块拖拽）。
 */
export function optimizeSvgClient(rawSvg: string, options: ClientOptimizeOptions): ClientOptimizeResult {
  const original = analyzeSvgText(rawSvg);
  const appliedRules: string[] = [];
  let svg = rawSvg;

  // 1. 基础安全清理（防止危险标签）
  svg = svg
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*["'][^"']*["']/gi, '');

  // 2. 移除 XML 声明、注释与设计软件元数据
  if (options.removeCommentsAndMetadata) {
    const before = svg;
    svg = svg
      .replace(/<\?xml[^>]*\?>/gi, '')
      .replace(/<!DOCTYPE[^>]*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(?:metadata|title|desc)\b[^>]*>[\s\S]*?<\/(?:metadata|title|desc)>/gi, '')
      .replace(
        /\s+(?:inkscape|sodipodi|sketch|illustrator|xmlns:(?:inkscape|sodipodi|sketch))(?::[\w-]+)?\s*=\s*"[^"]*"/gi,
        ''
      );
    if (svg !== before) {
      appliedRules.push('移除 XML 声明、注释与设计软件元数据');
    }
  }

  // 3. 缩短颜色值 rgb() -> #rrggbb & #aabbcc -> #abc
  if (options.shortenColors) {
    let colorOps = 0;
    svg = svg.replace(/rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)/gi, (_, r, g, b) => {
      colorOps++;
      const toHex = (v: string) => Math.max(0, Math.min(255, Number(v))).toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    });
    svg = svg.replace(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3(?![0-9a-fA-F])/g, (_, a, b, c) => {
      colorOps++;
      return `#${a.toLowerCase()}${b.toLowerCase()}${c.toLowerCase()}`;
    });
    if (colorOps > 0) {
      appliedRules.push(`颜色标准化与压缩（优化 ${colorOps} 处颜色表示）`);
    }
  }

  // 4. 清理默认冗余属性
  if (options.removeDefaultAttrs) {
    let attrOps = 0;
    svg = svg.replace(
      /\s+(?:(?:fill-opacity|stroke-opacity|opacity)\s*=\s*"1(?:\.0+)?"|stroke\s*=\s*"none"|fill-rule\s*=\s*"nonzero"|stroke-dashoffset\s*=\s*"0(?:px)?"|stroke-miterlimit\s*=\s*"4")/gi,
      () => {
        attrOps++;
        return '';
      }
    );
    if (attrOps > 0) {
      appliedRules.push(`属性精简（移除 ${attrOps} 处默认冗余属性）`);
    }
  }

  // 5. 裁剪微碎路径（可选，专门治理 VTracer 噪点碎块）
  if (options.pruneTinyPaths) {
    let pruned = 0;
    const minLen = Math.max(4, options.tinyPathMinLen);
    svg = svg.replace(/<path\b[^>]*\bd\s*=\s*"([^"]*)"[^>]*\/\s*>/gi, (match, dVal: string) => {
      const compactLen = dVal.trim().length;
      if (compactLen < minLen) {
        pruned++;
        return '';
      }
      return match;
    });
    if (pruned > 0) {
      appliedRules.push(`碎块治理：移除 ${pruned} 条超短微碎 <path>（d 长度 < ${minLen}）`);
    }
  }

  // 6. 浮点坐标精度裁剪
  const precision = Math.max(0, Math.min(4, Math.round(options.precision)));
  let roundedCount = 0;
  svg = svg.replace(
    /(\b(?:d|points|viewBox|transform|x|y|x1|y1|x2|y2|cx|cy|r|rx|ry|width|height|stroke-width)\s*=\s*")([^"]+)(")/gi,
    (_, prefix: string, val: string, suffix: string) => {
      const nextVal = val
        .replace(/-?\d+\.\d+/g, (num) => {
          const out = roundDecimalStr(num, precision);
          if (out !== num) roundedCount++;
          return out;
        })
        .replace(/\s{2,}/g, ' ')
        .trim();
      return `${prefix}${nextVal}${suffix}`;
    }
  );
  if (roundedCount > 0) {
    appliedRules.push(`坐标精度裁剪：保留 ${precision} 位小数（精简 ${roundedCount} 处浮点值）`);
  }

  // 7. 递归移除空容器 <g> / <defs>
  if (options.removeEmptyContainers) {
    let removed = 0;
    for (let pass = 0; pass < 5; pass++) {
      let passCount = 0;
      svg = svg.replace(/<(?:g|defs)\b[^>]*>\s*<\/(?:g|defs)>/gi, () => {
        passCount++;
        return '';
      });
      removed += passCount;
      if (passCount === 0) break;
    }
    if (removed > 0) {
      appliedRules.push(`结构折叠：移除 ${removed} 个空 <g>/<defs> 容器`);
    }
  }

  // 8. 压缩空白与换行
  if (options.minifyWhitespace) {
    svg = svg
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+\/>/g, '/>')
      .trim();
    appliedRules.push('空白压缩：移除标签间冗余缩进与换行');
  }

  const optimized = analyzeSvgText(svg);
  const savedBytes = original.bytes - optimized.bytes;
  const reductionPercent =
    original.bytes > 0 ? Number(((savedBytes / original.bytes) * 100).toFixed(2)) : 0;

  return {
    optimizedSvg: svg,
    original,
    optimized,
    savedBytes,
    reductionPercent,
    appliedRules,
  };
}

/**
 * 内置冗余演示 SVG（含元数据、长浮点坐标、rgb 颜色、默认属性、空分组及微碎噪点路径），
 * 用于免上传即可直观体验压缩瘦身效果与视觉保真度校验。
 */
export const DEMO_VERBOSE_SVG = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<!-- Generated by Vector Graphics Benchmark Suite (Verbose Export) -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0.0000 0.0000 512.0000 512.0000" width="512" height="512">
  <metadata>
    <rdf:RDF>Vector Graphics Quality Benchmark Demo Metadata Block</rdf:RDF>
  </metadata>
  <title>Aurora Mountain Emblem</title>
  <desc>Sample vector scene with verbose coordinates and redundant attributes</desc>
  <defs>
    <linearGradient id="skyGrad" x1="0.0000%" y1="0.0000%" x2="0.0000%" y2="100.0000%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="55%" stop-color="#1e293b" />
      <stop offset="100%" stop-color="#334155" />
    </linearGradient>
    <linearGradient id="sunGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffee55" />
      <stop offset="100%" stop-color="#ff8800" />
    </linearGradient>
  </defs>
  <defs></defs>
  <g id="empty-wrapper-1">
    <g id="empty-nested"></g>
  </g>
  <rect x="0.0000" y="0.0000" width="512.0000" height="512.0000" rx="44.0000" fill="url(#skyGrad)" opacity="1.0" stroke="none" />
  <circle cx="356.12345" cy="142.87654" r="64.50001" fill="url(#sunGrad)" fill-opacity="1.00" stroke="none" />
  <circle cx="356.12345" cy="142.87654" r="88.25000" fill="none" stroke="rgb(255, 221, 51)" stroke-width="2.5000" stroke-opacity="0.35" />
  <path d="M 0.0000 356.2451 C 62.3412 318.9981 118.6743 245.1289 178.4421 248.9912 C 236.7745 252.6612 289.1123 331.4488 352.9910 318.2211 C 412.5512 305.8891 464.1189 258.4412 512.0000 282.1190 L 512.0000 512.0000 L 0.0000 512.0000 Z" fill="rgb(30, 64, 175)" fill-opacity="1" stroke="none" fill-rule="nonzero" />
  <path d="M 0.0000 402.8812 C 74.1123 366.5512 142.8891 312.3312 224.6612 332.9911 C 296.3312 351.1189 368.4412 404.2218 442.1190 368.7745 C 474.3312 353.2210 496.8812 344.1190 512.0000 350.0000 L 512.0000 512.0000 L 0.0000 512.0000 Z" fill="rgb(15, 118, 110)" opacity="1.0" stroke="none" fill-rule="nonzero" />
  <path d="M 94.1234 268.4567 L 178.4421 154.3321 L 262.8891 268.4567 Z" fill="#ffffff" fill-opacity="0.16" stroke="none" />
  <path d="M 148.2211 196.3312 L 178.4421 154.3321 L 208.6612 196.3312 L 188.4412 188.2211 L 178.4421 198.4412 L 166.1123 188.2211 Z" fill="#ffffff" fill-opacity="0.92" stroke="none" />
  <path d="M 68.1123 112.4412 C 118.4412 88.2211 174.1123 102.4412 228.8812 78.9912" fill="none" stroke="#33ffcc" stroke-width="6.0000" stroke-linecap="round" opacity="0.85" />
  <path d="M 92.4412 144.8812 C 148.2211 122.4412 204.5512 134.8812 256.3312 108.4412" fill="none" stroke="#66ccff" stroke-width="4.5000" stroke-linecap="round" opacity="0.72" />
  <circle cx="96.1234" cy="76.5432" r="3.2000" fill="#ffffff" opacity="1" stroke="none" />
  <circle cx="164.8765" cy="54.3210" r="2.4000" fill="#ffeeaa" opacity="1" stroke="none" />
  <circle cx="248.4321" cy="68.9123" r="2.8000" fill="#ffffff" opacity="1" stroke="none" />
  <circle cx="432.1123" cy="82.4412" r="3.0000" fill="#99eeff" opacity="1" stroke="none" />
  <!-- Simulated VTracer micro-speckle noise paths -->
  <path d="M 12 12 L 13 12 Z" fill="#ffffff" opacity="0.2" />
  <path d="M 48 20 L 49 20 Z" fill="#ffffff" opacity="0.2" />
  <path d="M 102 38 L 103 38 Z" fill="#ffffff" opacity="0.2" />
  <path d="M 210 26 L 211 26 Z" fill="#ffffff" opacity="0.2" />
  <path d="M 312 44 L 313 44 Z" fill="#ffffff" opacity="0.2" />
  <path d="M 418 52 L 419 52 Z" fill="#ffffff" opacity="0.2" />
</svg>`;

/**
 * 内置「标准档 vs 精细档」基准测试对照组：模拟同一张参考原图的不同精度矢量化结果。
 */
export const DEMO_BENCHMARK_COARSE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect x="0" y="0" width="512" height="512" rx="44" fill="#1e293b"/>
  <circle cx="356" cy="143" r="64" fill="#ffaa22"/>
  <polygon points="0,356 178,249 353,318 512,282 512,512 0,512" fill="#1e40af"/>
  <polygon points="0,403 225,333 442,369 512,350 512,512 0,512" fill="#0f766e"/>
  <polygon points="94,268 178,154 263,268" fill="#ffffff" fill-opacity="0.16"/>
  <polygon points="148,196 178,154 209,196" fill="#ffffff" fill-opacity="0.88"/>
  <path d="M68 112 L229 79" fill="none" stroke="#3fc" stroke-width="6" stroke-linecap="round"/>
</svg>`;
