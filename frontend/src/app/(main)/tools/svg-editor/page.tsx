'use client';

import { useRef, useState, useCallback, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDropzone } from 'react-dropzone';
import { Header } from '@/components/layout/header';
import {
  SvgCanvasEditor,
  INIT_TRANSFORM,
  DEFAULT_ADJUST,
  isAdjustDefault,
  type Transform,
  type CropRect,
  type AdjustParams,
} from '@/components/svg-editor/svg-canvas';
import { LayerPanel, type LayerItem } from '@/components/svg-editor/layer-panel';
import { PathEditCanvas, type PathEditCanvasHandle } from '@/components/svg-editor/path-edit-canvas';
import { SvgCodeDrawer } from '@/components/svg-code-drawer';
import { ThumbnailImage } from '@/components/thumbnail-image';
import { getMyFiles, saveSvg } from '@/lib/api/files';
import { assetUrl } from '@/lib/api/client';
import { useAuthStore } from '@/stores/auth-store';
import type { FileItem } from '@/types/api';
import {
  Upload,
  Save,
  RotateCw,
  Maximize2,
  Crop,
  RotateCcw,
  Undo2,
  Redo2,
  Trash2,
  FileImage,
  Loader2,
  ArrowLeft,
  X,
  Move,
  FlipHorizontal,
  FlipVertical,
  Eye,
  ArrowLeftRight,
  ArrowUpDown,
  Expand,
  Sliders,
  ChevronDown,
  RefreshCw,
  Share2,
  Sparkles,
  GitFork,
  Code2,
} from 'lucide-react';

const EDITOR_DRAFT_KEY = 'vg_editor_draft_v1';
const MAX_CANVAS_W = 800;
const MAX_CANVAS_H = 600;

function computeCanvasSize(svgContent: string): { w: number; h: number } {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgContent, 'image/svg+xml');
    const root = doc.documentElement;
    let w = MAX_CANVAS_W;
    let h = MAX_CANVAS_H;
    const vb = root.getAttribute('viewBox');
    if (vb) {
      const parts = vb.trim().split(/[\s,]+/).map(Number);
      if (
        parts.length === 4 &&
        parts.every((n) => !isNaN(n)) &&
        parts[2] > 0 &&
        parts[3] > 0
      ) {
        w = parts[2];
        h = parts[3];
      }
    } else {
      const wa = parseFloat(root.getAttribute('width') || '0');
      const ha = parseFloat(root.getAttribute('height') || '0');
      if (wa > 0 && ha > 0) {
        w = wa;
        h = ha;
      }
    }
    const ratio = Math.min(MAX_CANVAS_W / w, MAX_CANVAS_H / h, 1);
    return { w: Math.round(w * ratio), h: Math.round(h * ratio) };
  } catch {
    return { w: MAX_CANVAS_W, h: MAX_CANVAS_H };
  }
}

type ScaleMode = 'all' | 'x' | 'y';

export default function SvgEditorPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <main className="min-h-screen flex items-center justify-center text-white/50">
            <Loader2 className="w-6 h-6 animate-spin text-[#f9cf00]" />
          </main>
        </>
      }
    >
      <SvgEditorContent />
    </Suspense>
  );
}

function SvgEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileIdParam = searchParams.get('fileId');
  const forkPostIdParam = searchParams.get('forkPostId');
  const fileUrlParam = searchParams.get('fileUrl');
  const postTitleParam = searchParams.get('postTitle');
  const [forkInfo, setForkInfo] = useState<{ postId: string; title: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [svgContent, setSvgContent] = useState<string>('');
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [baseName, setBaseName] = useState<string>('edited');
  const [customName, setCustomName] = useState<string>('');
  const [publishing, setPublishing] = useState(false);
  const token = useAuthStore((s) => s.token);

  const [transform, setTransform] = useState<Transform>(INIT_TRANSFORM);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [showColor, setShowColor] = useState(false);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('all');
  const [adjust, setAdjust] = useState<AdjustParams>(DEFAULT_ADJUST);

  const [canvasW, setCanvasW] = useState(MAX_CANVAS_W);
  const [canvasH, setCanvasH] = useState(MAX_CANVAS_H);

  const [history, setHistory] = useState<Transform[]>([INIT_TRANSFORM]);
  const [histIdx, setHistIdx] = useState(0);

  const [showPicker, setShowPicker] = useState(false);
  const [codeDrawerOpen, setCodeDrawerOpen] = useState(false);
  // 编辑模式：'transform' = 变换/裁剪/调整（现有）；'path-edit' = 曲线编辑（新）
  const [mode, setMode] = useState<'transform' | 'path-edit'>('transform');
  // 曲线编辑模式下的图层列表和选中项
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
    const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const pathEditCanvasRef = useRef<PathEditCanvasHandle>(null);
  const [canUndoPath, setCanUndoPath] = useState(false);
  const [canRedoPath, setCanRedoPath] = useState(false);
  /** 强制重挂载 PathEditCanvas（用于"恢复原图"） */
  const [pathCanvasKey, setPathCanvasKey] = useState(0);
  // 备份最初的 SVG 数据，用于恢复原图
  const originalSvgRef = useRef<string>('');
  /** 是否显示"元素过多"提示卡片 */
  const [showElementWarning, setShowElementWarning] = useState(false);
  const toggleLayerHidden = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
    const setLayersVisibleBatch = (ids: string[], visible: boolean) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (visible) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  // 监听图层数量，超过阈值时弹提示
  useEffect(() => {
    setShowElementWarning(layers.length > 2000);
  }, [layers]);

  /** 恢复原图：清空所有编辑和隐藏状态 */
  const handleResetPathEdit = () => {
    if (originalSvgRef.current) {
      setSvgContent(originalSvgRef.current);
    }
    setHiddenIds(new Set());
    setSelectedLayerId(null);
    setCanUndoPath(false);
    setCanRedoPath(false);
    setPathCanvasKey((k) => k + 1);
  };

  /** 保存曲线编辑结果 */
  const handleSavePathEdit = async () => {
    if (!pathEditCanvasRef.current) return;
    const svg = pathEditCanvasRef.current.getCurrentSvg();
    if (!svg) {
      setMsg({ type: 'err', text: '没有可保存的内容' });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const finalName = (customName || baseName || 'edited').trim();
      const result = await saveSvg(finalName, svg);
      setMsg({ type: 'ok', text: '已保存：' + result.name });
      setTimeout(() => router.push('/my/files'), 1200);
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof Error ? e.message : '保存失败',
      });
    } finally {
      setSaving(false);
    }
  };
  const [reselectOpen, setReselectOpen] = useState(false);
  const reselectRef = useRef<HTMLDivElement>(null);
  const [myFiles, setMyFiles] = useState<FileItem[]>([]);
  const [loadingPicker, setLoadingPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [draftInfo, setDraftInfo] = useState<{
    updatedAt: number;
    svg: string;
    baseName?: string;
    customName?: string;
    mode?: 'transform' | 'path-edit';
  } | null>(null);

  // 挂载时检测是否有未保存草稿（仅在没有从 URL 指定 fileId 时提示）
  useEffect(() => {
    if (fileIdParam) return;
    try {
      const raw = localStorage.getItem(EDITOR_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.svg && typeof parsed.svg === 'string' && parsed.svg.trim().length > 0) {
          setDraftInfo({
            updatedAt: parsed.updatedAt || Date.now(),
            svg: parsed.svg,
            baseName: parsed.baseName,
            customName: parsed.customName,
            mode: parsed.mode,
          });
        }
      }
    } catch {}
  }, [fileIdParam]);

  // 编辑内容变更时，防抖自动保存至 localStorage
  useEffect(() => {
    if (!svgContent) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          EDITOR_DRAFT_KEY,
          JSON.stringify({
            svg: svgContent,
            baseName,
            customName,
            mode,
            updatedAt: Date.now(),
          })
        );
      } catch {}
    }, 1500);
    return () => clearTimeout(timer);
  }, [svgContent, baseName, customName, mode]);

  const restoreDraft = () => {
    if (!draftInfo) return;
    resetEditState(draftInfo.customName || draftInfo.baseName || 'edited', draftInfo.svg);
    if (draftInfo.mode) setMode(draftInfo.mode);
    setDraftInfo(null);
    setMsg({ type: 'ok', text: '已恢复上次编辑的草稿' });
  };

  const discardDraft = () => {
    try {
      localStorage.removeItem(EDITOR_DRAFT_KEY);
    } catch {}
    setDraftInfo(null);
  };

  const resetEditState = (name: string, content: string) => {
    setSvgContent(content);
    originalSvgRef.current = content;
    setBaseName(name);
    setCustomName(name);
    setTransform(INIT_TRANSFORM);
    setCrop(null);
    setCropMode(false);
    setShowOriginal(false);
    setScaleMode('all');
    setAdjust(DEFAULT_ADJUST);
    setHistory([INIT_TRANSFORM]);
    setHistIdx(0);
    setMsg(null);
    const size = computeCanvasSize(content);
    setCanvasW(size.w);
    setCanvasH(size.h);
  };

  const handleFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.svg')) {
      setMsg({ type: 'err', text: '请选择 SVG 文件' });
      return;
    }
    try {
      const text = await file.text();
      resetEditState(file.name.replace(/\.svg$/i, ''), text);
    } catch {
      setMsg({ type: 'err', text: '读取文件失败' });
    }
  };

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    await handleFile(file);
  };

  // 需求 8：从 URL 的 fileId 加载 SVG
  useEffect(() => {
    if (!fileIdParam) return;
    const id = Number(fileIdParam);
    if (isNaN(id)) return;

    (async () => {
      setLoadingInitial(true);
      try {
        const allFiles = await getMyFiles();
        const found = allFiles.find((x) => x.id === id);
        if (!found || !found.svgUrl) {
          setMsg({ type: 'err', text: '文件不存在或没有 SVG 内容' });
          return;
        }
        const res = await fetch(assetUrl(found.svgUrl));
        const text = await res.text();
        resetEditState(found.name.replace(/\.svg$/i, ''), text);
      } catch {
        setMsg({ type: 'err', text: '加载文件失败' });
      } finally {
        setLoadingInitial(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileIdParam]);

  // 从 URL 的 fork 参数载入待二次创作的 SVG
  useEffect(() => {
    if (!forkPostIdParam || !fileUrlParam) return;
    setForkInfo({ postId: forkPostIdParam, title: postTitleParam || '原作品' });
    (async () => {
      setLoadingInitial(true);
      try {
        const res = await fetch(assetUrl(fileUrlParam));
        const text = await res.text();
        resetEditState((postTitleParam || 'fork') + '-remix', text);
        setMsg({ type: 'ok', text: `已成功载入作品《${postTitleParam || '作品'}》进行二次创作` });
      } catch {
        setMsg({ type: 'err', text: '加载原作品 SVG 失败' });
      } finally {
        setLoadingInitial(false);
      }
    })();
  }, [forkPostIdParam, fileUrlParam, postTitleParam]);

  // 点击外部关闭"重新选择"下拉
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (reselectRef.current && !reselectRef.current.contains(e.target as Node)) {
        setReselectOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpenPicker = async () => {
    setShowPicker(true);
    if (myFiles.length > 0) return;
    setLoadingPicker(true);
    try {
      const files = await getMyFiles();
      setMyFiles(files.filter((f) => f.name && f.name.toLowerCase().endsWith('.svg')));
    } catch {
      setMsg({ type: 'err', text: '加载我的文件失败' });
    } finally {
      setLoadingPicker(false);
    }
  };

  const handlePickFile = async (f: FileItem) => {
    if (!f.svgUrl) return;
    try {
      const res = await fetch(assetUrl(f.svgUrl));
      const text = await res.text();
      setShowPicker(false);
      resetEditState(f.name.replace(/\.svg$/i, ''), text);
    } catch {
      setMsg({ type: 'err', text: '加载文件内容失败' });
    }
  };

  const pushHistory = useCallback(
    (t: Transform) => {
      setHistory((h) => {
        const newH = h.slice(0, histIdx + 1);
        newH.push(t);
        const trimmed = newH.length > 50 ? newH.slice(-50) : newH;
        setHistIdx(trimmed.length - 1);
        return trimmed;
      });
    },
    [histIdx]
  );

  const undo = () => {
    if (histIdx <= 0) return;
    const ni = histIdx - 1;
    setHistIdx(ni);
    setTransform(history[ni]);
  };

  const redo = () => {
    if (histIdx >= history.length - 1) return;
    const ni = histIdx + 1;
    setHistIdx(ni);
    setTransform(history[ni]);
  };

  const handleReset = () => {
    if (originalSvgRef.current) {
      setSvgContent(originalSvgRef.current);
    }
    setTransform(INIT_TRANSFORM);
    setAdjust(DEFAULT_ADJUST);
    setCrop(null);
    setCropMode(false);
    pushHistory(INIT_TRANSFORM);
  };

  // 用 ref 追踪最新 transform，避免 handleCommit 拿到 stale 闭包
  const transformRef = useRef(transform);
  transformRef.current = transform;

  const handleCommit = () => pushHistory(transformRef.current);

  const updateTransform = (patch: Partial<Transform>) => {
    setTransform((t) => ({ ...t, ...patch }));
  };

  const setRotate = (v: number) => updateTransform({ rotate: v });
  const setScale = (v: number) => {
    if (scaleMode === 'all') updateTransform({ scaleX: v, scaleY: v });
    else if (scaleMode === 'x') updateTransform({ scaleX: v });
    else updateTransform({ scaleY: v });
  };

  const currentScale =
    scaleMode === 'all'
      ? (transform.scaleX + transform.scaleY) / 2
      : scaleMode === 'x'
      ? transform.scaleX
      : transform.scaleY;

  const serializeNode = (n: Node): string => {
    if (n.nodeType === Node.ELEMENT_NODE) return (n as Element).outerHTML;
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? '';
    if (n.nodeType === Node.COMMENT_NODE) return `<!--${n.textContent}-->`;
    return '';
  };

  const buildExportSvg = (): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgContent, 'image/svg+xml');
    const root = doc.documentElement;
    const inner = Array.from(root.childNodes).map(serializeNode).join('');

    const CENTER_X = canvasW / 2;
    const CENTER_Y = canvasH / 2;

    const sx = transform.flipH ? -transform.scaleX : transform.scaleX;
    const sy = transform.flipV ? -transform.scaleY : transform.scaleY;

    const transformStr = [
      `translate(${CENTER_X + transform.tx} ${CENTER_Y + transform.ty})`,
      `rotate(${transform.rotate})`,
      `scale(${sx} ${sy})`,
      `translate(${-CENTER_X} ${-CENTER_Y})`,
    ].join(' ');

    const hasCrop = crop && crop.w > 2 && crop.h > 2;
    const cropDefs = hasCrop
      ? `<defs><clipPath id="editor-crop-clip"><rect x="${crop!.x}" y="${crop!.y}" width="${crop!.w}" height="${crop!.h}"/></clipPath></defs>`
      : '';
    const openClip = hasCrop ? '<g clip-path="url(#editor-crop-clip)">' : '';
    const closeClip = hasCrop ? '</g>' : '';

    let adjustDefs = '';
    let adjustAttr = '';
    if (!isAdjustDefault(adjust)) {
      const bv = adjust.brightness / 100;
      const cv = adjust.contrast / 100;
      const sv = adjust.saturate / 100;
      const tv = adjust.temperature / 100;
      const slope = bv * cv;
      const intercept = (1 - cv) / 2;
      const rW = 1 + tv * 0.3;
      const bW = 1 - tv * 0.3;
      const sharpAmt = (adjust.clarity + adjust.sharpness) / 100;
      const k = sharpAmt * 0.8;
      const convolve =
        sharpAmt > 0.01
          ? `<feConvolveMatrix order="3" kernelMatrix="0 ${-k} 0 ${-k} ${1 + 4 * k} ${-k} 0 ${-k} 0" preserveAlpha="true"/>`
          : '';
      adjustDefs = `<defs><filter id="editor-adjust" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="${slope}" intercept="${intercept}"/><feFuncG type="linear" slope="${slope}" intercept="${intercept}"/><feFuncB type="linear" slope="${slope}" intercept="${intercept}"/></feComponentTransfer><feColorMatrix type="saturate" values="${sv}"/><feColorMatrix type="matrix" values="${rW} 0 0 0 0 0 1 0 0 0 0 0 ${bW} 0 0 0 0 0 1 0"/>${convolve}</filter></defs>`;
      adjustAttr = ' filter="url(#editor-adjust)"';
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasW} ${canvasH}" width="${canvasW}" height="${canvasH}">${cropDefs}${adjustDefs}${openClip}<g transform="${transformStr}"${adjustAttr}>${inner}</g>${closeClip}</svg>`;
  };

  const getCurrentSvg = useCallback(() => {
    if (mode === 'path-edit') {
      return pathEditCanvasRef.current?.getCurrentSvg() || null;
    }
    return buildExportSvg();
  }, [mode, buildExportSvg]);

  const handleSave = async () => {
    const svg = getCurrentSvg();
    if (!svg) {
      setMsg({ type: 'err', text: '没有可保存的内容' });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const finalName = (customName || baseName || 'edited').trim();
      const result = await saveSvg(finalName, svg);
      try {
        localStorage.removeItem(EDITOR_DRAFT_KEY);
      } catch {}
      setDraftInfo(null);
      setMsg({ type: 'ok', text: `已保存：${result.name}` });
      setTimeout(() => router.push('/my/files'), 1200);
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof Error ? e.message : '保存失败',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!token) {
      setMsg({ type: 'err', text: '请先登录后再发布作品' });
      setTimeout(() => router.push('/login?redirect=' + encodeURIComponent('/tools/svg-editor')), 1200);
      return;
    }
    const svg = getCurrentSvg();
    if (!svg) {
      setMsg({ type: 'err', text: '没有可发布的内容' });
      return;
    }
    setPublishing(true);
    setMsg(null);
    try {
      const finalName = (customName || baseName || 'edited').trim();
      const result = await saveSvg(finalName, svg);
      try {
        localStorage.removeItem(EDITOR_DRAFT_KEY);
      } catch {}
      setDraftInfo(null);
      setMsg({ type: 'ok', text: '已保存至文件，正在跳转到社区发布...' });
      setTimeout(() => {
        const forkParams = forkInfo
          ? `&forkPostId=${encodeURIComponent(forkInfo.postId)}&forkTitle=${encodeURIComponent(forkInfo.title)}`
          : '';
        router.push(`/community/publish?fileId=${result.id}&title=${encodeURIComponent(result.name)}${forkParams}`);
      }, 500);
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof Error ? e.message : '保存失败',
      });
      setPublishing(false);
    }
  };

  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;
  return (
    <div className="min-h-screen relative">
      <Header />

      <main className="relative z-10 max-w-[1600px] mx-auto px-6 pt-8 pb-24">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-2xl font-bold text-white">SVG 编辑器</h1>
          </div>

          {svgContent && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCodeDrawerOpen((v) => !v)}
                className={
                  'px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 border ' +
                  (codeDrawerOpen
                    ? 'bg-[#f9cf00] text-black border-[#f9cf00]'
                    : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10')
                }
                title="实时查看与双向编辑 <svg> XML 源码"
              >
                <Code2 className="w-3.5 h-3.5" />
                SVG 源码
              </button>
              <button
                onClick={handleSave}
                disabled={saving || publishing}
                className="px-3 py-2 rounded-lg bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00] text-xs font-medium hover:bg-[#f9cf00]/25 disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> 保存中...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" /> 保存到我的文件
                  </>
                )}
              </button>
              <button
                onClick={handlePublish}
                disabled={saving || publishing}
                className="px-3 py-2 rounded-lg bg-[#f9cf00] text-black text-xs font-semibold hover:bg-[#f9cf00]/90 disabled:opacity-50 transition-colors flex items-center gap-1.5 shadow-sm"
                title="保存并直接发布到社区广场"
              >
                {publishing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> 发布中...
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" /> 发布作品
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {draftInfo && !svgContent && (
          <div className="flex items-center justify-between px-4 py-3 mb-6 rounded-xl bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-xs text-white/90">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f9cf00] shrink-0" />
              <span>
                检测到上次未保存的编辑草稿（{draftInfo.customName || draftInfo.baseName || '文件'}，{new Date(draftInfo.updatedAt).toLocaleTimeString()}），是否恢复？
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={restoreDraft}
                className="px-3 py-1.5 rounded-lg bg-[#f9cf00] text-black font-semibold hover:bg-[#f9cf00]/90 transition-colors shadow-sm"
              >
                恢复草稿
              </button>
              <button
                onClick={discardDraft}
                className="px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                丢弃
              </button>
            </div>
          </div>
        )}

        {forkInfo && (
          <div className="flex items-center justify-between px-4 py-3 mb-6 rounded-xl bg-purple-500/10 border border-purple-500/30 text-xs text-purple-200">
            <div className="flex items-center gap-2">
              <GitFork className="w-4 h-4 text-purple-400 shrink-0" />
              <span>
                正在基于社区作品《<strong>{forkInfo.title}</strong>》进行二次创作。编辑完成后发布将自动注明原作者出处并向其发送站内通知。
              </span>
            </div>
            <button
              onClick={() => setForkInfo(null)}
              className="px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
            >
              取消关联
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
            {loadingInitial ? (
              <div className="glass-card p-16 flex flex-col items-center justify-center gap-3 text-white/60">
                <div className="w-8 h-8 border-2 border-white/20 border-t-[#f9cf00] rounded-full animate-spin" />
                <p className="text-sm">正在加载 SVG…</p>
              </div>
            ) : svgContent ? (
              mode === 'path-edit' ? (
                <PathEditCanvas
                  key={pathCanvasKey}
                  ref={pathEditCanvasRef}
                  svgContent={svgContent}
                  selectedId={selectedLayerId}
                  hiddenIds={hiddenIds}
                  onLayersChange={setLayers}
                  onSelect={setSelectedLayerId}
                  onHistoryChange={(u, r) => {
                    setCanUndoPath(u);
                    setCanRedoPath(r);
                  }}
                />
              ) : (
                <SvgCanvasEditor
                  svgContent={svgContent}
                  transform={transform}
                  crop={crop}
                  cropMode={cropMode}
                  canvasW={canvasW}
                  canvasH={canvasH}
                  showOriginal={showOriginal}
                  adjust={adjust}
                  onTransformChange={setTransform}
                  onCropChange={setCrop}
                  onCommit={handleCommit}
                />
              )
            ) : (
              <EmptyState onFile={handleFile} onPickFromMine={handleOpenPicker} />
            )}

            <div className="glass-card p-5 flex flex-col gap-5">
              {svgContent && (
                <div className="glass-card p-1">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { k: 'transform', label: '图像变换' },
                        { k: 'path-edit', label: '曲线编辑' },
                      ] as const
                    ).map(({ k, label }) => (
                      <button
                        key={k}
                        onClick={() => {
                          if (mode === 'transform' && k === 'path-edit') {
                            // 从变换切到曲线：把变换结果“焊死”到 svgContent 里
                            const appliedSvg = buildExportSvg();
                            setSvgContent(appliedSvg);
                            // 重置变换状态，防止重复叠加
                            setTransform(INIT_TRANSFORM);
                            setCrop(null);
                            setAdjust(DEFAULT_ADJUST);
                          } else if (mode === 'path-edit' && k === 'transform') {
                            // 从曲线切到变换：把曲线编辑结果写回 svgContent
                            const currentSvg = pathEditCanvasRef.current?.getCurrentSvg();
                            if (currentSvg) setSvgContent(currentSvg);
                          }
                          setMode(k);
                        }}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                          mode === k
                            ? 'bg-[#f9cf00]/15 text-[#f9cf00]'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showElementWarning && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2.5 text-xs text-amber-200/90">
                  <p className="font-medium mb-0.5">⚠️ 元素过多</p>
                  <p className="text-[11px] text-amber-200/70">
                    当前 SVG 有 {layers.length} 个元素，编辑可能卡顿。
                    建议先在图像变换模式处理，或使用简单图形。
                  </p>
                </div>
              )}
              {mode === 'path-edit' ? (
                <>
                  <LayerPanel
                    layers={layers}
                    selectedId={selectedLayerId}
                    onSelect={setSelectedLayerId}
                    hiddenIds={hiddenIds}
                    onToggleVisible={toggleLayerHidden}
                    onSetVisibleBatch={setLayersVisibleBatch}
                    onDelete={(id) => pathEditCanvasRef.current?.deleteById(id)}
                  />
                  <div className="glass-card p-2">
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => pathEditCanvasRef.current?.undo()}
                        disabled={!canUndoPath}
                        className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1"
                      >
                        <Undo2 className="w-3.5 h-3.5" /> 撤销
                      </button>
                      <button
                        onClick={() => pathEditCanvasRef.current?.redo()}
                        disabled={!canRedoPath}
                        className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1"
                      >
                        <Redo2 className="w-3.5 h-3.5" /> 重做
                      </button>
                      <button
                        onClick={handleResetPathEdit}
                        className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> 恢复原图
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSave}
                      disabled={saving || publishing}
                      className="btn-primary flex-1 py-3 flex items-center justify-center gap-2 text-xs"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> 保存中...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" /> 保存文件
                        </>
                      )}
                    </button>
                    <button
                      onClick={handlePublish}
                      disabled={saving || publishing}
                      className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-medium flex items-center justify-center gap-2 text-xs transition-colors"
                      title="保存并发布到社区"
                    >
                      {publishing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> 发布中...
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4 text-[#f9cf00]" /> 发布作品
                        </>
                      )}
                    </button>
                  </div>
                  <div className="relative" ref={reselectRef}>
                    <button
                      onClick={() => setReselectOpen((v) => !v)}
                      className="w-full py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors flex items-center justify-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> 重新选择
                    </button>
                    {reselectOpen && (
                      <div className="absolute bottom-full left-0 mb-2 w-full rounded-xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden z-50">
                        <button
                          onClick={() => {
                            setReselectOpen(false);
                            handleUploadClick();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-white/80 hover:bg-white/5 transition-colors text-left"
                        >
                          <Upload className="w-3.5 h-3.5" /> 从本地选择
                        </button>
                        <button
                          onClick={() => {
                            setReselectOpen(false);
                            handleOpenPicker();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-white/80 hover:bg-white/5 transition-colors text-left"
                        >
                          <FileImage className="w-3.5 h-3.5" /> 从我的文件选
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
              <div className="border-b border-white/10 pb-5">
                <h3 className="text-sm font-medium text-white/70 mb-3">
                  文件
                </h3>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="文件名（不含 .svg）"
                  className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-[#f9cf00]/50"
                />
              </div>

              <div className="border-b border-white/10 pb-5">
                <button
                  onClick={() => setShowCompose((v) => !v)}
                  className="w-full flex items-center justify-between hover:opacity-80 transition-opacity mb-3"
                >
                  <h3 className="text-sm font-medium text-white/70 flex items-center gap-2">
                    <Move className="w-3.5 h-3.5" /> 构图调整
                  </h3>
                  <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showCompose ? 'rotate-180' : ''}`} />
                </button>
                {showCompose && (
                  <div className="space-y-4 pt-2">
                    {/* 旋转 */}
                    <div>
                      <p className="text-xs text-white/50 mb-2 flex items-center gap-1.5">
                        <RotateCw className="w-3 h-3" /> 旋转
                      </p>
                      <SliderRow
                        label="角度"
                        value={transform.rotate}
                        min={-180}
                        max={180}
                        step={1}
                        suffix="°"
                        onChange={setRotate}
                        onCommit={handleCommit}
                      />
                      <div className="grid grid-cols-4 gap-1.5 mt-3">
                        {[-90, 0, 90, 180].map((deg) => (
                          <button
                            key={deg}
                            onClick={() => {
                              updateTransform({ rotate: deg });
                              handleCommit();
                            }}
                            className="py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors"
                          >
                            {deg > 0 ? `+${deg}` : deg}°
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 翻转 */}
                    <div>
                      <p className="text-xs text-white/50 mb-2 flex items-center gap-1.5">
                        <ArrowLeftRight className="w-3 h-3" /> 翻转
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            updateTransform({ flipH: !transform.flipH });
                            handleCommit();
                          }}
                          className={`py-2 rounded-lg border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                            transform.flipH
                              ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                              : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          <FlipHorizontal className="w-3.5 h-3.5" /> 左右
                        </button>
                        <button
                          onClick={() => {
                            updateTransform({ flipV: !transform.flipV });
                            handleCommit();
                          }}
                          className={`py-2 rounded-lg border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                            transform.flipV
                              ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                              : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          <FlipVertical className="w-3.5 h-3.5" /> 上下
                        </button>
                      </div>
                    </div>

                    {/* 缩放 */}
                    <div>
                      <p className="text-xs text-white/50 mb-2 flex items-center gap-1.5">
                        <Maximize2 className="w-3 h-3" /> 缩放
                      </p>
                      <div className="grid grid-cols-3 gap-1 mb-3 rounded-lg bg-white/5 border border-white/10 p-1">
                        {(
                          [
                            { k: 'all', label: '整体', icon: Expand },
                            { k: 'x', label: '横向', icon: ArrowLeftRight },
                            { k: 'y', label: '纵向', icon: ArrowUpDown },
                          ] as const
                        ).map(({ k, label, icon: Icon }) => (
                          <button
                            key={k}
                            onClick={() => setScaleMode(k)}
                            className={`py-1.5 rounded-md text-xs flex items-center justify-center gap-1 transition-colors ${
                              scaleMode === k
                                ? 'bg-[#f9cf00]/15 text-[#f9cf00]'
                                : 'text-white/60 hover:text-white'
                            }`}
                          >
                            <Icon className="w-3 h-3" /> {label}
                          </button>
                        ))}
                      </div>
                      <SliderRow
                        label="倍数"
                        value={currentScale}
                        min={0.1}
                        max={3}
                        step={0.01}
                        suffix="x"
                        onChange={setScale}
                        onCommit={handleCommit}
                      />
                    </div>

                    {/* 平移 */}
                    <div>
                      <p className="text-xs text-white/50 mb-2 flex items-center gap-1.5">
                        <Move className="w-3 h-3" /> 平移
                      </p>
                      <div className="flex items-center justify-between text-xs text-white/50 mb-2">
                        <span>X: {Math.round(transform.tx)}</span>
                        <span>Y: {Math.round(transform.ty)}</span>
                      </div>
                      <p className="text-xs text-white/40">直接拖拽画布移动内容</p>
                      <button
                        onClick={() => {
                          updateTransform({ tx: 0, ty: 0 });
                          handleCommit();
                        }}
                        className="mt-3 w-full py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors"
                      >
                        重置平移
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-b border-white/10 pb-5">
                <h3 className="text-sm font-medium text-white/70 mb-3 flex items-center gap-2">
                  <Crop className="w-3.5 h-3.5" /> 裁剪
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (cropMode) {
                        // 应用裁剪，写入 svgContent
                        const appliedSvg = buildExportSvg();
                        setSvgContent(appliedSvg);
                        setTransform(INIT_TRANSFORM);
                        setCrop(null);
                        setCropMode(false);
                      } else {
                        setCrop({ x: 0, y: 0, w: canvasW, h: canvasH });
                        setCropMode(true);
                      }
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-xs transition-colors ${
                      cropMode
                        ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]'
                        : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {cropMode ? '应用并退出' : '进入裁剪'}
                  </button>
                  {crop && (
                    <button
                      onClick={() => {
                        // 应用裁剪，写入 svgContent
                        const appliedSvg = buildExportSvg();
                        setSvgContent(appliedSvg);
                        setTransform(INIT_TRANSFORM);
                        setCrop(null);
                        setCropMode(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {cropMode && (
                  <p className="text-xs text-white/40 mt-2">
                    拖拽四边或四角的黄色把手调整裁剪框
                  </p>
                )}
              </div>

              <div className="border-b border-white/10 pb-5">
                <button
                  onClick={() => setShowColor((v) => !v)}
                  className="w-full flex items-center justify-between hover:opacity-80 transition-opacity mb-3"
                >
                  <h3 className="text-sm font-medium text-white/70 flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5" /> 色彩调整
                  </h3>
                  <div className="flex items-center gap-3">
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setAdjust(DEFAULT_ADJUST);
                        handleCommit();
                      }}
                      className="text-xs text-white/40 hover:text-white/70 transition-colors"
                    >
                      重置
                    </span>
                    <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showColor ? 'rotate-180' : ''}`} />
                  </div>
                </button>
                {showColor && (
                  <div className="pt-2">
                    <SliderRow
                      label="亮度"
                      value={adjust.brightness}
                      min={0}
                      max={200}
                      step={1}
                      suffix="%"
                      onChange={(v) => setAdjust((a) => ({ ...a, brightness: v }))}
                      onCommit={handleCommit}
                    />
                    <div className="mt-3">
                      <SliderRow
                        label="对比度"
                        value={adjust.contrast}
                        min={0}
                        max={200}
                        step={1}
                        suffix="%"
                        onChange={(v) => setAdjust((a) => ({ ...a, contrast: v }))}
                        onCommit={handleCommit}
                      />
                    </div>
                    <div className="mt-3">
                      <SliderRow
                        label="饱和度"
                        value={adjust.saturate}
                        min={0}
                        max={200}
                        step={1}
                        suffix="%"
                        onChange={(v) => setAdjust((a) => ({ ...a, saturate: v }))}
                        onCommit={handleCommit}
                      />
                    </div>
                    <div className="mt-3">
                      <SliderRow
                        label="色温"
                        value={adjust.temperature}
                        min={-100}
                        max={100}
                        step={1}
                        suffix=""
                        onChange={(v) => setAdjust((a) => ({ ...a, temperature: v }))}
                        onCommit={handleCommit}
                      />
                    </div>
                    <div className="mt-3">
                      <SliderRow
                        label="清晰度"
                        value={adjust.clarity}
                        min={0}
                        max={100}
                        step={1}
                        suffix="%"
                        onChange={(v) => setAdjust((a) => ({ ...a, clarity: v }))}
                        onCommit={handleCommit}
                      />
                    </div>
                    <div className="mt-3">
                      <SliderRow
                        label="锐度"
                        value={adjust.sharpness}
                        min={0}
                        max={100}
                        step={1}
                        suffix="%"
                        onChange={(v) => setAdjust((a) => ({ ...a, sharpness: v }))}
                        onCommit={handleCommit}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="flex gap-2 mb-3">
                  <button
                    onClick={undo}
                    disabled={!canUndo}
                    className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Undo2 className="w-3.5 h-3.5 inline mr-1" /> 撤销
                  </button>
                  <button
                    onClick={redo}
                    disabled={!canRedo}
                    className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Redo2 className="w-3.5 h-3.5 inline mr-1" /> 重做
                  </button>
                </div>
                <button
                  onClick={handleReset}
                  className="w-full py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 inline mr-1" /> 重置全部
                </button>
              </div>

              <button
                onMouseDown={() => setShowOriginal(true)}
                onMouseUp={() => setShowOriginal(false)}
                onMouseLeave={() => setShowOriginal(false)}
                onTouchStart={() => setShowOriginal(true)}
                onTouchEnd={() => setShowOriginal(false)}
                className={`py-2 rounded-lg border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                  showOriginal
                    ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                    : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {showOriginal ? '松开回编辑' : '按住查看原图'}
              </button>

              <div className="flex gap-2">
                <button
                  onClick={mode === 'path-edit' ? handleSavePathEdit : handleSave}
                  disabled={saving || publishing}
                  className="btn-primary flex-1 py-3 flex items-center justify-center gap-2 text-xs"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> 保存中...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" /> 保存文件
                    </>
                  )}
                </button>
                <button
                  onClick={handlePublish}
                  disabled={saving || publishing}
                  className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-medium flex items-center justify-center gap-2 text-xs transition-colors"
                  title="保存并发布到社区"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> 发布中...
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4 text-[#f9cf00]" /> 发布作品
                    </>
                  )}
                </button>
              </div>

              <div className="relative" ref={reselectRef}>
                <button
                  onClick={() => setReselectOpen((v) => !v)}
                  className="w-full py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors flex items-center justify-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> 重新选择
                </button>
                {reselectOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-full rounded-xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden z-50">
                    <button
                      onClick={() => {
                        setReselectOpen(false);
                        handleUploadClick();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-white/80 hover:bg-white/5 transition-colors text-left"
                    >
                      <Upload className="w-3.5 h-3.5" /> 从本地选择
                    </button>
                    <button
                      onClick={() => {
                        setReselectOpen(false);
                        handleOpenPicker();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-white/80 hover:bg-white/5 transition-colors text-left"
                    >
                      <FileImage className="w-3.5 h-3.5" /> 从我的文件选
                    </button>
                  </div>
                )}
              </div>
                </>
              )}
            </div>
          </div>
      </main>

      <SvgCodeDrawer
        open={codeDrawerOpen && !!svgContent}
        onClose={() => setCodeDrawerOpen(false)}
        getSvgCode={() => getCurrentSvg() || svgContent}
        syncTrigger={{ svgContent, transform, crop, adjust, mode, canUndoPath, canRedoPath }}
        onApplySvgCode={(newSvg) => {
          resetEditState(customName || baseName || 'edited', newSvg);
          setPathCanvasKey((k) => k + 1);
        }}
        title="SVG 编辑器源码实时查看与修改"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        className="hidden"
        onChange={handleFileChange}
      />

      {showPicker && (
        <FilePickerModal
          files={myFiles}
          loading={loadingPicker}
          onPick={handlePickFile}
          onClose={() => setShowPicker(false)}
        />
      )}

      {msg && (
        <div
          className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg text-sm shadow-2xl z-50 ${
            msg.type === 'ok'
              ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]'
              : 'bg-red-500/15 border border-red-500/50 text-red-400'
          }`}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}
function EmptyState({
  onFile,
  onPickFromMine,
}: {
  onFile: (f: File) => void;
  onPickFromMine: () => void;
}) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) onFile(acceptedFiles[0]);
    },
    [onFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/svg+xml': ['.svg'] },
    multiple: false,
  });

  return (
    <div
      {...getRootProps()}
      className={`w-full h-full min-h-[400px] flex items-center justify-center rounded-2xl border-2 border-dashed transition-all cursor-pointer ${
        isDragActive
          ? 'border-[#f9cf00] bg-[#f9cf00]/10 scale-[1.01]'
          : 'border-white/20 hover:border-white/40'
      }`}
      style={{ backdropFilter: 'blur(12px)', background: 'rgba(255,255,255,0.04)' }}
    >
      <input {...getInputProps()} />
      <div className="flex flex-col items-center gap-5">
        <div
          className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-colors ${
            isDragActive ? 'bg-[#f9cf00]/20' : 'bg-white/5'
          }`}
        >
          <Upload
            className={`w-10 h-10 ${
              isDragActive ? 'text-[#f9cf00]' : 'text-white/50'
            }`}
          />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-semibold text-white mb-2">
            {isDragActive ? '松开上传' : '拖拽 SVG 到这里'}
          </h2>
          <p className="text-sm text-white/50">
            或点击选择文件，仅支持 .svg 格式
          </p>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPickFromMine();
          }}
          className="mt-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/80 text-sm hover:bg-white/10 transition-colors flex items-center gap-2"
        >
          <FileImage className="w-4 h-4" /> 从我的文件选
        </button>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (v: number) => void;
  onCommit: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-white/50 mb-2">
        <span>{label}</span>
        <span className="text-white/80">
          {typeof value === 'number' ? value.toFixed(step < 1 ? 2 : 0) : value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        onMouseUp={onCommit}
        onTouchEnd={onCommit}
        className="w-full accent-[#f9cf00]"
      />
    </div>
  );
}

function FilePickerModal({
  files,
  loading,
  onPick,
  onClose,
}: {
  files: FileItem[];
  loading: boolean;
  onPick: (f: FileItem) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div
        className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-semibold text-white">选择文件</h3>
          <button
            onClick={onClose}
            className="p-1 rounded text-white/50 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-[#f9cf00] animate-spin" />
            </div>
          ) : files.length === 0 ? (
            <div className="text-center py-12 text-white/50 text-sm">
              还没有 SVG 文件
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {files.map((f) => (
                <button
                  key={f.id}
                  onClick={() => onPick(f)}
                  className="group p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#f9cf00]/50 transition-all text-left"
                >
                  <div className="aspect-square rounded-lg bg-black/40 mb-2 overflow-hidden flex items-center justify-center">
                    {(f.thumbnailUrl || f.svgUrl) ? (
                      <ThumbnailImage
                        src={assetUrl(f.thumbnailUrl || f.svgUrl)}
                        alt={f.name}
                        className="w-full h-full object-contain p-2"
                        fallbackSrc={f.svgUrl ? assetUrl(f.svgUrl) : undefined}
                      />
                    ) : (
                      <FileImage className="w-8 h-8 text-white/20" />
                    )}
                  </div>
                  <p className="text-xs text-white/80 truncate">{f.name}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
