'use client';

import { useState, useRef, useEffect } from 'react';

interface ThumbnailImageProps {
  src: string;
  alt: string;
  /** 骨架背景色，默认深色 */
  skeletonClass?: string;
  /** 图片样式 */
  className?: string;
  onClick?: () => void;
  /** 加载失败时的降级图片 URL */
  fallbackSrc?: string;
}

/**
 * 带骨架 + 淡入的图片。
 * 用途：文件列表缩略图，避免加载大 SVG 时页面卡顿或出现裂图。
 *
 * 逻辑：
 * 1. 先显示骨架方块（灰色）
 * 2. 图片加载完成 → 骨架淡出、图片淡入
 * 3. 加载失败 → 尝试 fallbackSrc；再失败显示裂图占位
 */
export function ThumbnailImage({
  src,
  alt,
  className = '',
  skeletonClass = 'bg-white/5',
  onClick,
  fallbackSrc,
}: ThumbnailImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  const displaySrc = errored && usingFallback ? '' : usingFallback && fallbackSrc ? fallbackSrc : src;

  const handleLoad = () => setLoaded(true);

  const handleError = () => {
    if (!usingFallback && fallbackSrc) {
      setUsingFallback(true);
    } else {
      setErrored(true);
    }
  };

  const [inView, setInView] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' } // 提前 200px 开始加载
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-full">
      {/* 骨架 */}
      {(!inView || (!loaded && !errored)) && (
        <div className={`absolute inset-0 animate-pulse ${skeletonClass}`} />
      )}

      {/* 裂图占位 */}
      {errored && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/5 text-white/30 text-xs">
          无缩略图
        </div>
      )}

      {/* 图片 */}
      {displaySrc && !errored && (
        <img
          src={displaySrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          onClick={onClick}
          className={`${className} transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}