'use client';

/**
 * 隔离的 SVG 预览组件。
 *
 * 用 <iframe> 把 SVG 放入独立渲染上下文，避免大 SVG 拖累主页面性能。
 *
 * 背景：50MB SVG 挂在主 DOM 上时，浏览器每次交互都要重新光栅化该层，
 *      导致 INP 高达 1800ms+。
 *
 * 方案：iframe 有独立的渲染上下文，主页面交互时 iframe 内容可复用缓存，
 *      不再重绘。
 *
 * 保留真 SVG DOM：iframe 内是完整的 SVG 元素，未来可加交互。
 */

import { useEffect, useState } from 'react';

interface Props {
  /** 完整 SVG 字符串 */
  svgContent: string;
}

export function IsolatedSvgPreview({ svgContent }: Props) {
  const [blobUrl, setBlobUrl] = useState<string>('');

  useEffect(() => {
    if (!svgContent) return;

    // 移除 XML 声明（HTML 内嵌不需要，且可能导致解析问题）
    let cleanSvg = svgContent.replace(/<\?xml[^?]*\?>/g, '').trim();

    // 【关键修复 2026-10-12】SVG 无 viewBox 时，width/height 会被当作"内容尺寸"
    // 导致容器小了只能看到左上角。主动补 viewBox 让 SVG 能正确缩放。
    const svgTagMatch = cleanSvg.match(/<svg\b([^>]*)>/);
    if (svgTagMatch) {
      const attrs = svgTagMatch[1];
      const hasViewBox = /\bviewBox\s*=/.test(attrs);
      if (!hasViewBox) {
        // 从 width/height 属性提取尺寸（可能是 "2500" 或 "2500px"）
        const wMatch = attrs.match(/\bwidth\s*=\s*["']?([\d.]+)/);
        const hMatch = attrs.match(/\bheight\s*=\s*["']?([\d.]+)/);
        if (wMatch && hMatch) {
          const w = wMatch[1];
          const h = hMatch[1];
          cleanSvg = cleanSvg.replace(/<svg\b/, `<svg viewBox="0 0 ${w} ${h}"`);
          console.log(`[IsolatedSvgPreview] 自动补 viewBox="0 0 ${w} ${h}"`);
        }
      }
    }

    // 构造最小 HTML 文档，居中显示 SVG
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    overflow: hidden;
  }
  svg {
    max-width: 100%;
    max-height: 100%;
    display: block;
  }
</style>
</head>
<body>${cleanSvg}</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [svgContent]);

  if (!blobUrl) return null;

  return (
    <iframe
      src={blobUrl}
      style={{
        width: '100%',
        height: '100%',
        border: 'none',
        background: 'transparent',
        display: 'block',
      }}
      sandbox="allow-same-origin"
      title="SVG Preview"
    />
  );
}
