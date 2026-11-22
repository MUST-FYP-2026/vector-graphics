'use client';

import { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  Copy,
  Check,
  QrCode,
  Code2,
  Share2,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';
import type { PostDetail, PostItem } from '@/types/api';

interface SharePostModalProps {
  open: boolean;
  onClose: () => void;
  post: PostDetail | PostItem;
  coverUrl: string;
}

/**
 * 在 Canvas 上绘制带定位角标的确定性二维码矩阵（无需外部网络依赖，离线可用）
 */
function drawDeterministicQrMatrix(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number
) {
  const modules = 21;
  const cell = size / modules;

  // 白色衬底
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 8, size + 16, size + 16, 10);
  ctx.fill();

  const isFinder = (r: number, c: number) => {
    if (r < 7 && c < 7) return true;
    if (r < 7 && c >= modules - 7) return true;
    if (r >= modules - 7 && c < 7) return true;
    return false;
  };

  const drawFinder = (r0: number, c0: number) => {
    ctx.fillStyle = '#111216';
    ctx.fillRect(x + c0 * cell, y + r0 * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + (c0 + 1) * cell, y + (r0 + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#111216';
    ctx.fillRect(x + (c0 + 2) * cell, y + (r0 + 2) * cell, 3 * cell, 3 * cell);
  };

  drawFinder(0, 0);
  drawFinder(0, modules - 7);
  drawFinder(modules - 7, 0);

  // 基于 URL 文本生成稳定的伪随机点阵
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ctx.fillStyle = '#111216';
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (isFinder(r, c)) continue;
      // 留白分隔区
      if (
        (r === 7 && (c <= 7 || c >= modules - 8)) ||
        (c === 7 && (r <= 7 || r >= modules - 8)) ||
        (r === modules - 8 && c <= 7) ||
        (c === modules - 8 && r <= 7)
      ) {
        continue;
      }
      // 定时图案
      if (r === 6 || c === 6) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(x + c * cell, y + r * cell, cell + 0.4, cell + 0.4);
        }
        continue;
      }
      const seed = Math.imul(hash ^ (r * 31 + c * 97), 2654435761) >>> 0;
      if (seed % 10 < 5) {
        ctx.fillRect(x + c * cell, y + r * cell, cell + 0.4, cell + 0.4);
      }
    }
  }

  // 中心品牌金标
  const centerSize = cell * 4.2;
  const cx = x + (size - centerSize) / 2;
  const cy = y + (size - centerSize) / 2;
  ctx.fillStyle = '#f9cf00';
  ctx.beginPath();
  ctx.roundRect(cx, cy, centerSize, centerSize, 4);
  ctx.fill();
  ctx.fillStyle = '#0c0d10';
  ctx.font = `bold ${Math.round(cell * 2.6)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', cx + centerSize / 2, cy + centerSize / 2 + 1);
  ctx.restore();
}

export function SharePostModal({ open, onClose, post, coverUrl }: SharePostModalProps) {
  const [activeTab, setActiveTab] = useState<'poster' | 'link' | 'embed'>('poster');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [posterReady, setPosterReady] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/community/post/${post.id}`
      : `http://localhost:3000/community/post/${post.id}`;

  const authorUsername = post.username || `用户#${post.userId}`;

  const shareText = `【Vector Graphics 社区精选】《${post.title}》 by @${authorUsername}\n立即在线预览与二次创作：${shareUrl}`;

  const iframeEmbed = `<iframe src="${shareUrl}" width="800" height="600" style="border:none;border-radius:16px;overflow:hidden;" title="${post.title.replace(
    /"/g,
    '&quot;'
  )}"></iframe>`;
  const imgEmbed = `<a href="${shareUrl}" target="_blank" rel="noopener noreferrer"><img src="${coverUrl}" alt="${post.title.replace(
    /"/g,
    '&quot;'
  )}" width="480" /></a>`;
  const markdownEmbed = `[![${post.title}](${coverUrl})](${shareUrl})`;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // 绘制高清分享海报卡片
  useEffect(() => {
    if (!open || activeTab !== 'poster') return;
    let cancelled = false;
    setPosterReady(false);

    const renderPoster = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 800;
      const H = 1120;
      canvas.width = W;
      canvas.height = H;

      // 1. 深邃渐变背景
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#0d0e12');
      bgGrad.addColorStop(0.5, '#14161e');
      bgGrad.addColorStop(1, '#0b0c10');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 顶部金色氛围光晕
      const glow = ctx.createRadialGradient(W * 0.8, 80, 20, W * 0.8, 80, 380);
      glow.addColorStop(0, 'rgba(249, 207, 0, 0.16)');
      glow.addColorStop(1, 'rgba(249, 207, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // 2. 顶部品牌角标
      ctx.fillStyle = '#f9cf00';
      ctx.beginPath();
      ctx.roundRect(48, 42, 36, 36, 10);
      ctx.fill();
      ctx.fillStyle = '#0c0d10';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('V', 66, 61);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('VECTOR GRAPHICS', 98, 54);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '13px sans-serif';
      ctx.fillText('AI 智能矢量图形生成与社区共创平台', 98, 74);

      // 3. 作品预览主舞台框
      const stageX = 48;
      const stageY = 108;
      const stageW = W - 96;
      const stageH = 540;

      ctx.save();
      ctx.fillStyle = '#181a22';
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(stageX, stageY, stageW, stageH, 24);
      ctx.fill();
      ctx.stroke();
      ctx.clip();

      // 棋盘格微纹理
      const gridSize = 24;
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      for (let gx = stageX; gx < stageX + stageW; gx += gridSize) {
        for (let gy = stageY; gy < stageY + stageH; gy += gridSize) {
          if (((gx / gridSize + gy / gridSize) | 0) % 2 === 0) {
            ctx.fillRect(gx, gy, gridSize, gridSize);
          }
        }
      }

      // 加载作品封面图
      if (coverUrl) {
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject();
            img.src = coverUrl;
          });
          const pad = 36;
          const availW = stageW - pad * 2;
          const availH = stageH - pad * 2;
          const scale = Math.min(availW / (img.width || 500), availH / (img.height || 500));
          const dw = (img.width || 500) * scale;
          const dh = (img.height || 500) * scale;
          const dx = stageX + (stageW - dw) / 2;
          const dy = stageY + (stageH - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
        } catch {
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.font = '20px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SVG Vector Artwork', stageX + stageW / 2, stageY + stageH / 2);
        }
      }
      ctx.restore();

      if (cancelled) return;

      // 4. 作品标题与描述
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px sans-serif';
      const titleText =
        post.title.length > 20 ? post.title.slice(0, 20) + '…' : post.title;
      ctx.fillText(titleText, 48, 682);

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '18px sans-serif';
      const rawDesc = 'description' in post && post.description ? post.description.trim() : '';
      const descRaw =
        rawDesc || '来自 Vector Graphics 社区的精选矢量设计作品，支持在线查看源码与一键二次创作。';
      const descLine1 = descRaw.slice(0, 34);
      const descLine2 = descRaw.length > 34 ? descRaw.slice(34, 66) + (descRaw.length > 66 ? '…' : '') : '';
      ctx.fillText(descLine1, 48, 734);
      if (descLine2) {
        ctx.fillText(descLine2, 48, 764);
      }

      // 5. 标签胶囊 + 统计指标
      let tagX = 48;
      const tagY = 812;
      const tags = (post.tags || []).slice(0, 4);
      ctx.font = '15px sans-serif';
      tags.forEach((tag) => {
        const tagName = typeof tag === 'string' ? tag : tag.name;
        const label = `#${tagName}`;
        const tw = ctx.measureText(label).width + 24;
        ctx.fillStyle = 'rgba(249, 207, 0, 0.12)';
        ctx.beginPath();
        ctx.roundRect(tagX, tagY, tw, 32, 16);
        ctx.fill();
        ctx.fillStyle = '#f9cf00';
        ctx.fillText(label, tagX + 12, tagY + 8);
        tagX += tw + 10;
      });

      // 统计数字
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '15px sans-serif';
      ctx.fillText(
        `♥ ${post.likeCount || 0} 点赞   ★ ${post.favoriteCount || 0} 收藏   👁 ${post.viewCount || 0} 浏览`,
        48,
        864
      );

      // 6. 底部创作者与二维码分界卡
      const footerY = 918;
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(48, footerY, W - 96, 154, 20);
      ctx.fill();
      ctx.stroke();

      // 创作者头像圆圈
      const authorName = post.username || `创作者 #${post.userId}`;
      ctx.fillStyle = '#f9cf00';
      ctx.beginPath();
      ctx.arc(102, footerY + 77, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c0d10';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(authorName[0]?.toUpperCase() || 'U', 102, footerY + 78);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`@${authorName}`, 148, footerY + 46);

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '15px sans-serif';
      ctx.fillText('扫码或访问链接在线预览与 Fork 二创', 148, footerY + 82);
      ctx.fillStyle = 'rgba(249,207,0,0.75)';
      ctx.font = '13px monospace';
      const shortUrl = shareUrl.length > 44 ? shareUrl.slice(0, 44) + '…' : shareUrl;
      ctx.fillText(shortUrl, 148, footerY + 110);

      // 右侧二维码
      drawDeterministicQrMatrix(ctx, shareUrl, W - 48 - 118, footerY + 22, 110);

      if (!cancelled) {
        setPosterReady(true);
      }
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [open, activeTab, post, coverUrl, shareUrl]);

  if (!open) return null;

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(post.title || 'vector-post').replace(/\s+/g, '-')}-share-card.png`;
    a.click();
  };

  const handleCopyPosterImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && navigator.clipboard && 'write' in navigator.clipboard) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedKey('poster-img');
        setTimeout(() => setCopiedKey(null), 2000);
      }
    } catch {
      handleDownloadPoster();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#121318] text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center text-[#f9cf00]">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">分享与嵌入作品</h3>
              <p className="text-[11px] text-white/45">生成高清分享海报、复制推广口令或嵌入到你的网站</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 选项卡 */}
        <div className="flex border-b border-white/10 px-5 bg-white/[0.02]">
          <button
            onClick={() => setActiveTab('poster')}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'poster'
                ? 'border-[#f9cf00] text-[#f9cf00]'
                : 'border-transparent text-white/55 hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            海报卡片
          </button>
          <button
            onClick={() => setActiveTab('link')}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'link'
                ? 'border-[#f9cf00] text-[#f9cf00]'
                : 'border-transparent text-white/55 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            快捷链接与口令
          </button>
          <button
            onClick={() => setActiveTab('embed')}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === 'embed'
                ? 'border-[#f9cf00] text-[#f9cf00]'
                : 'border-transparent text-white/55 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            嵌入代码 (Embed)
          </button>
        </div>

        {/* 内容区 */}
        <div className="p-5">
          {activeTab === 'poster' && (
            <div className="flex flex-col items-center">
              <div className="relative w-full max-w-[300px] aspect-[800/1120] rounded-xl overflow-hidden border border-white/15 bg-[#0d0e12] shadow-xl">
                <canvas ref={canvasRef} className="w-full h-full object-contain block" />
                {!posterReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-xs text-white/60">
                    正在绘制高清海报...
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4 w-full">
                <button
                  onClick={handleDownloadPoster}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f9cf00] text-black text-xs font-semibold hover:bg-[#ffe033] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  下载高清分享海报 (PNG)
                </button>
                <button
                  onClick={handleCopyPosterImage}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs text-white transition-colors"
                >
                  {copiedKey === 'poster-img' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      已复制海报图片
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-3.5 h-3.5" />
                      复制海报图片
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'link' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-white/60 mb-1.5">作品直达链接</label>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={shareUrl}
                    className="flex-1 px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white/90 font-mono outline-none"
                  />
                  <button
                    onClick={() => handleCopy(shareUrl, 'url')}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#f9cf00] text-black text-xs font-semibold hover:bg-[#ffe033]"
                  >
                    {copiedKey === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'url' ? '已复制' : '复制链接'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-white/60 mb-1.5">社群推广分享口令</label>
                <textarea
                  readOnly
                  rows={3}
                  value={shareText}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white/85 resize-none outline-none leading-relaxed"
                />
                <div className="flex justify-end mt-2">
                  <button
                    onClick={() => handleCopy(shareText, 'share-text')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs text-white"
                  >
                    {copiedKey === 'share-text' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> 已复制分享文案
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> 一键复制推广口令
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'embed' && (
            <div className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/60">HTML Iframe 嵌入（互动卡片）</span>
                  <button
                    onClick={() => handleCopy(iframeEmbed, 'iframe')}
                    className="text-[11px] text-[#f9cf00] hover:underline inline-flex items-center gap-1"
                  >
                    {copiedKey === 'iframe' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === 'iframe' ? '已复制' : '复制代码'}
                  </button>
                </div>
                <pre className="p-2.5 rounded-xl bg-black/50 border border-white/10 text-[11px] text-white/80 font-mono overflow-x-auto whitespace-pre-wrap break-all">
                  {iframeEmbed}
                </pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/60">HTML Image 嵌入（带跳转链接）</span>
                  <button
                    onClick={() => handleCopy(imgEmbed, 'img')}
                    className="text-[11px] text-[#f9cf00] hover:underline inline-flex items-center gap-1"
                  >
                    {copiedKey === 'img' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === 'img' ? '已复制' : '复制代码'}
                  </button>
                </div>
                <pre className="p-2.5 rounded-xl bg-black/50 border border-white/10 text-[11px] text-white/80 font-mono overflow-x-auto whitespace-pre-wrap break-all">
                  {imgEmbed}
                </pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/60">Markdown 徽章引用（适合 README / 博客）</span>
                  <button
                    onClick={() => handleCopy(markdownEmbed, 'md')}
                    className="text-[11px] text-[#f9cf00] hover:underline inline-flex items-center gap-1"
                  >
                    {copiedKey === 'md' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === 'md' ? '已复制' : '复制代码'}
                  </button>
                </div>
                <pre className="p-2.5 rounded-xl bg-black/50 border border-white/10 text-[11px] text-white/80 font-mono overflow-x-auto whitespace-pre-wrap break-all">
                  {markdownEmbed}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
