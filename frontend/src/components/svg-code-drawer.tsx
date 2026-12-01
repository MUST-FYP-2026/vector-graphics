'use client';

import { useState, useEffect, useCallback } from 'react';
import { Code2, Copy, Check, RefreshCw, Wand2, X, FileCode, AlertCircle } from 'lucide-react';

/**
 * 将原始 SVG XML 字符串格式化为带 2 空格缩进的易读代码
 */
export function formatSvgXml(rawXml: string): string {
  if (!rawXml || !rawXml.trim()) return '';
  try {
    let xml = rawXml
      .replace(/>\s+</g, '><')
      .replace(/<svg\b/i, '\n<svg')
      .trim();

    const tokens = xml.split(/(?=<)|(?<=>)/g).map((t) => t.trim()).filter(Boolean);
    let indent = 0;
    const lines: string[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.startsWith('</')) {
        indent = Math.max(0, indent - 1);
        lines.push(`${'  '.repeat(indent)}${token}`);
      } else if (token.startsWith('<') && token.endsWith('/>')) {
        lines.push(`${'  '.repeat(indent)}${token}`);
      } else if (token.startsWith('<?') || token.startsWith('<!')) {
        lines.push(`${'  '.repeat(indent)}${token}`);
      } else if (token.startsWith('<')) {
        // 检查是否是 <text ...>内容</text> 这种单行闭合标签
        const nextToken = tokens[i + 1];
        const nextNextToken = tokens[i + 2];
        if (
          nextToken &&
          !nextToken.startsWith('<') &&
          nextNextToken &&
          nextNextToken.startsWith('</')
        ) {
          lines.push(`${'  '.repeat(indent)}${token}${nextToken}${nextNextToken}`);
          i += 2;
        } else if (nextToken && nextToken.startsWith('</')) {
          lines.push(`${'  '.repeat(indent)}${token}${nextToken}`);
          i += 1;
        } else {
          lines.push(`${'  '.repeat(indent)}${token}`);
          indent += 1;
        }
      } else {
        lines.push(`${'  '.repeat(indent)}${token}`);
      }
    }

    return lines.join('\n');
  } catch {
    return rawXml;
  }
}

export interface SvgCodeDrawerProps {
  open: boolean;
  onClose: () => void;
  /** 获取当前画板/编辑器的最新 SVG 字符串 */
  getSvgCode: () => string;
  /** 当画板发生变化时的版本号或内容依赖，用于实时同步到代码框 */
  syncTrigger?: unknown;
  /** 将编辑后的 SVG XML 应用回画板/编辑器 */
  onApplySvgCode: (newSvg: string) => void;
  title?: string;
}

export function SvgCodeDrawer({
  open,
  onClose,
  getSvgCode,
  syncTrigger,
  onApplySvgCode,
  title = 'SVG 源码实时查看与编辑',
}: SvgCodeDrawerProps) {
  const [code, setCode] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'svg' | 'embed' | null>(null);

  const showNotice = useCallback((text: string) => {
    setNoticeMsg(text);
    setTimeout(() => setNoticeMsg(null), 2000);
  }, []);

  const refreshFromCanvas = useCallback(() => {
    const raw = getSvgCode();
    setCode(formatSvgXml(raw));
    setIsDirty(false);
    setErrorMsg(null);
  }, [getSvgCode]);

  // 打开抽屉或画布内容更新且用户未处于未保存手改状态时，自动同步最新 SVG 源码
  useEffect(() => {
    if (open && !isDirty) {
      refreshFromCanvas();
    }
  }, [open, syncTrigger, isDirty, refreshFromCanvas]);

  // 刚打开时强制拉取一次最新代码
  useEffect(() => {
    if (open) {
      refreshFromCanvas();
    }
  }, [open, refreshFromCanvas]);

  const validateAndApply = useCallback(() => {
    const trimmed = code.trim();
    if (!trimmed.includes('<svg') || !trimmed.includes('</svg>')) {
      setErrorMsg('源码必须包含完整的 <svg> ... </svg> 根标签');
      return;
    }
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(trimmed, 'image/svg+xml');
      const parserError = doc.querySelector('parsererror');
      if (parserError) {
        setErrorMsg('XML 语法错误：请检查标签是否正确闭合或属性值是否加引号');
        return;
      }
      const svgEl = doc.querySelector('svg');
      if (!svgEl) {
        setErrorMsg('未找到有效的 <svg> 节点');
        return;
      }
      setErrorMsg(null);
      onApplySvgCode(trimmed);
      setIsDirty(false);
      showNotice('已将 SVG 源码同步应用到画布');
    } catch {
      setErrorMsg('解析 SVG 源码失败，请检查 XML 格式');
    }
  }, [code, onApplySvgCode, showNotice]);

  const handleCopySvg = async () => {
    const target = code.trim() || formatSvgXml(getSvgCode());
    if (!target) {
      setErrorMsg('当前暂无可复制的 SVG 代码');
      return;
    }
    try {
      await navigator.clipboard.writeText(target);
      setCopiedType('svg');
      showNotice('SVG 源码已复制到剪贴板');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setErrorMsg('复制失败，请手动全选复制');
    }
  };

  const handleCopyEmbed = async () => {
    const target = code.trim() || getSvgCode();
    if (!target) {
      setErrorMsg('当前暂无可复制的 SVG 代码');
      return;
    }
    try {
      const encoded = encodeURIComponent(target)
        .replace(/'/g, '%27')
        .replace(/"/g, '%22');
      const imgTag = `<img src="data:image/svg+xml;utf8,${encoded}" alt="Vector Graphic" />`;
      await navigator.clipboard.writeText(imgTag);
      setCopiedType('embed');
      showNotice('HTML <img> 嵌入代码已复制到剪贴板');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setErrorMsg('复制失败，请手动复制');
    }
  };

  if (!open) return null;

  const lineCount = code ? code.split('\n').length : 1;
  const byteSize = new Blob([code]).size;

  return (
    <div
      className="fixed top-[104px] right-3 bottom-3 z-30 flex flex-col overflow-hidden rounded-2xl border shadow-2xl transition-all"
      style={{
        width: 'min(440px, calc(100vw - 24px))',
        background: 'rgba(24, 24, 27, 0.96)',
        borderColor: 'rgba(255, 255, 255, 0.12)',
        backdropFilter: 'blur(16px)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-[#f2d06b]/20 text-[#f2d06b]">
            <Code2 className="size-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">{title}</span>
              {isDirty ? (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  未同步修改
                </span>
              ) : (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  已实时同步
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400">
              画布操作实时更新 XML · 修改源码后按 Ctrl/⌘+Enter 应用到画布
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          title="关闭源码抽屉"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 bg-black/25 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setCode((prev) => formatSvgXml(prev));
              showNotice('已格式化 XML 缩进');
            }}
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 transition hover:bg-white/10"
            title="美化 XML 缩进格式"
          >
            <Wand2 className="size-3.5 text-[#f2d06b]" />
            格式化
          </button>
          <button
            onClick={refreshFromCanvas}
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 transition hover:bg-white/10"
            title="从当前画布重新读取最新 SVG"
          >
            <RefreshCw className="size-3.5" />
            从画布刷新
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopySvg}
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 transition hover:bg-white/10"
            title="一键复制 <svg> 源代码"
          >
            {copiedType === 'svg' ? (
              <Check className="size-3.5 text-emerald-400" />
            ) : (
              <Copy className="size-3.5" />
            )}
            复制源码
          </button>
          <button
            onClick={handleCopyEmbed}
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200 transition hover:bg-white/10"
            title="复制可直接嵌入网页的 <img> Data URI 标签"
          >
            {copiedType === 'embed' ? (
              <Check className="size-3.5 text-emerald-400" />
            ) : (
              <FileCode className="size-3.5" />
            )}
            复制嵌入码
          </button>
        </div>
      </div>

      {/* Error or Notice Banner */}
      {errorMsg && (
        <div className="flex items-center gap-2 border-b border-red-500/30 bg-red-500/15 px-3.5 py-2 text-xs text-red-200">
          <AlertCircle className="size-4 shrink-0 text-red-400" />
          <span className="flex-1">{errorMsg}</span>
        </div>
      )}
      {noticeMsg && !errorMsg && (
        <div className="flex items-center gap-2 border-b border-emerald-500/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs text-emerald-200">
          <Check className="size-3.5 shrink-0 text-emerald-400" />
          <span className="flex-1">{noticeMsg}</span>
        </div>
      )}

      {/* Code Editor Area */}
      <div className="relative flex flex-1 overflow-hidden font-mono text-xs">
        {/* Line Numbers */}
        <div
          className="select-none border-r border-white/10 bg-black/30 py-3 pr-2.5 pl-3 text-right text-[11px] leading-[1.6] text-zinc-600"
          aria-hidden="true"
        >
          {Array.from({ length: Math.max(1, Math.min(lineCount, 999)) }).map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setIsDirty(true);
            if (errorMsg) setErrorMsg(null);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              validateAndApply();
            } else if (e.key === 'Tab') {
              e.preventDefault();
              const target = e.currentTarget;
              const start = target.selectionStart;
              const end = target.selectionEnd;
              const nextVal = code.substring(0, start) + '  ' + code.substring(end);
              setCode(nextVal);
              setIsDirty(true);
              requestAnimationFrame(() => {
                target.selectionStart = target.selectionEnd = start + 2;
              });
            }
          }}
          spellCheck={false}
          className="h-full w-full flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-[1.6] text-emerald-100 outline-none selection:bg-[#f2d06b]/30"
          placeholder="<svg viewBox=&quot;0 0 800 600&quot; xmlns=&quot;http://www.w3.org/2000/svg&quot;>..."
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-white/10 bg-black/40 px-4 py-2.5">
        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <span>{lineCount} 行</span>
          <span>·</span>
          <span>{(byteSize / 1024).toFixed(2)} KB</span>
        </div>
        <button
          onClick={validateAndApply}
          className="flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition shadow-sm"
          style={{
            background: isDirty ? '#f2d06b' : 'rgba(255,255,255,0.1)',
            color: isDirty ? '#1d1d1f' : '#e4e4e7',
          }}
        >
          同步应用到画布 (⌘/Ctrl+Enter)
        </button>
      </div>
    </div>
  );
}
