'use client';

/**
 * SVG 画板。
 *
 * 从零创建 SVG，支持绘制基本图形（圆 / 椭圆 / 矩形 / 线 / 多边形 / 画笔）。
 * 与「SVG 编辑器」区分：编辑器针对已有文件改形状，画板针对从零创建。
 */

import { useRef, useState, useCallback, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { useAuthStore } from '@/stores/auth-store';
import {
  DrawCanvas,
  CANVAS_W,
  CANVAS_H,
  type DrawTool,
  type AlignType,
  type DrawCanvasHandle,
  type NewShape,
} from '@/components/svg-canvas/draw-canvas';
import { SvgCodeDrawer } from '@/components/svg-code-drawer';
import { saveSvg, getMyFiles } from '@/lib/api/files';
import { assetUrl } from '@/lib/api/client';
import type { FileItem } from '@/types/api';
import { SHAPE_CATEGORIES } from '@/lib/shape-templates';
import {
  MousePointer2,
  Circle,
  Square,
  Minus,
  Type,
  Save,
  Loader2,
  Undo2,
  Redo2,
  Trash2,
  ArrowLeft,
  Hexagon,
  Pencil,
  CircleDot,
  X,
  Eye,
  EyeOff,
  Plus,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Palette,
  ArrowUp,
  ArrowDown,
  Upload,
  FileImage,
  FolderOpen,
  Share2,
  Sparkles,
  GitFork,
  Code2,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
} from 'lucide-react';

const CANVAS_DRAFT_KEY = 'vg_canvas_draft_v1';
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + CANVAS_W + ' ' + CANVAS_H + '" width="' + CANVAS_W + '" height="' + CANVAS_H + '"></svg>';

const MAIN_TOOLS: { key: DrawTool; label: string; icon: typeof MousePointer2 }[] = [
  { key: 'select', label: '选择', icon: MousePointer2 },
  { key: 'pencil', label: '画笔', icon: Pencil },
  { key: 'text', label: '文字', icon: Type },
];

const SHAPE_TOOLS: { key: DrawTool; label: string; icon: typeof MousePointer2 }[] = [
  { key: 'circle', label: '圆', icon: Circle },
  { key: 'rect', label: '矩形', icon: Square },
  { key: 'line', label: '直线', icon: Minus },
  { key: 'polygon', label: '多边形', icon: Hexagon },
];

const MAX_HISTORY = 50;

export default function SvgCanvasPage() {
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
      <SvgCanvasContent />
    </Suspense>
  );
}

function SvgCanvasContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const forkPostIdParam = searchParams.get('forkPostId');
  const fileUrlParam = searchParams.get('fileUrl');
  const postTitleParam = searchParams.get('postTitle');
  const [forkInfo, setForkInfo] = useState<{ postId: string; title: string } | null>(null);

  const canvasRef = useRef<DrawCanvasHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importMenuRef = useRef<HTMLDivElement>(null);
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [myFiles, setMyFiles] = useState<FileItem[]>([]);
  const [loadingPicker, setLoadingPicker] = useState(false);
  const [tool, setTool] = useState<DrawTool>('circle');
  const [svgContent, setSvgContent] = useState<string>(EMPTY_SVG);
  const [canvasKey, setCanvasKey] = useState(0);
  const [history, setHistory] = useState<string[]>([EMPTY_SVG]);
  const [histIdx, setHistIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const token = useAuthStore((s) => s.token);
  /** 图层列表（由 DrawCanvas 推送） */
  const [layers, setLayers] = useState<{ id: number; tag: string; label: string; visible: boolean }[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<number | null>(null);
  /** 真图层列表（由 DrawCanvas.getLayers 提供） */
  const [drawLayers, setDrawLayers] = useState<{ id: number; name: string; count: number; visible: boolean; current: boolean }[]>([]);
  /** 选中元素的当前样式 */
  const [selectedStyle, setSelectedStyle] = useState<{
    tag?: string;
    fill: string;
    stroke: string;
    strokeWidth: number;
    fillOpacity: number;
    strokeOpacity: number;
    strokeDasharray: string;
    text?: string;
    fontSize?: number;
    fontWeight?: string;
    fontFamily?: string;
    fontStyle?: string;
    letterSpacing?: number;
    stackIndex?: number;
    stackTotal?: number;
  } | null>(null);
  const [selectedCount, setSelectedCount] = useState(0);
  const [codeDrawerOpen, setCodeDrawerOpen] = useState(false);
  /** 右侧面板开关 */
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  /** 图形下拉菜单开关 */
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [shapeKey, setShapeKey] = useState<string>('circle');
  const [layersCollapsed, setLayersCollapsed] = useState(false);
  const [styleCollapsed, setStyleCollapsed] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [draftInfo, setDraftInfo] = useState<{ updatedAt: number; svg: string } | null>(null);

  // 页面挂载时检测是否有未保存草稿
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CANVAS_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.svg && parsed.svg !== EMPTY_SVG && typeof parsed.svg === 'string') {
          setDraftInfo({ updatedAt: parsed.updatedAt || Date.now(), svg: parsed.svg });
        }
      }
    } catch {}
  }, []);

  // 二次创作来源检测与加载
  useEffect(() => {
    if (forkPostIdParam && fileUrlParam) {
      setForkInfo({ postId: forkPostIdParam, title: postTitleParam || '原作品' });
      fetch(assetUrl(fileUrlParam))
        .then((res) => res.text())
        .then((text) => {
          if (text.includes('<svg')) {
            setSvgContent(text);
            setHistory([EMPTY_SVG, text]);
            setHistIdx(1);
            setCanvasKey((k) => k + 1);
            setMsg({ type: 'ok', text: `已成功载入作品《${postTitleParam || '作品'}》进行二次创作` });
          }
        })
        .catch(() => {
          setMsg({ type: 'err', text: '加载原作品 SVG 失败' });
        });
    }
  }, [forkPostIdParam, fileUrlParam, postTitleParam]);

  // 绘制内容变更时，防抖自动保存至 localStorage
  useEffect(() => {
    if (!svgContent || svgContent === EMPTY_SVG) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          CANVAS_DRAFT_KEY,
          JSON.stringify({ svg: svgContent, updatedAt: Date.now() })
        );
      } catch {}
    }, 1200);
    return () => clearTimeout(timer);
  }, [svgContent]);

  const restoreDraft = () => {
    if (!draftInfo) return;
    setSvgContent(draftInfo.svg);
    setHistory([EMPTY_SVG, draftInfo.svg]);
    setHistIdx(1);
    setCanvasKey((k) => k + 1);
    setDraftInfo(null);
    setMsg({ type: 'ok', text: '已恢复上次未保存的草稿' });
  };

  const discardDraft = () => {
    try {
      localStorage.removeItem(CANVAS_DRAFT_KEY);
    } catch {}
    setDraftInfo(null);
  };

  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;

  const handleShapeAdded = useCallback((shape: NewShape) => {
    setTimeout(() => {
      const svg = canvasRef.current?.getSvg();
      if (!svg) return;
      setHistory((h) => {
        const trimmed = h.slice(0, histIdx + 1);
        trimmed.push(svg);
        const final = trimmed.length > MAX_HISTORY ? trimmed.slice(-MAX_HISTORY) : trimmed;
        setHistIdx(final.length - 1);
        return final;
      });
      if (shape.tag === 'text') {
        setTool('select');
        setSidePanelOpen(true);
        setStyleCollapsed(false);
        const s = canvasRef.current?.getSelectedStyle();
        setSelectedStyle(s || null);
        setSelectedCount(canvasRef.current?.getSelectedCount() || 1);
      }
    }, 0);
    refreshDrawLayers();
  }, [histIdx]);

  /** 图形被移动/拉伸后 → 抓快照入历史 */
  const handleShapeModified = useCallback(() => {
    const svg = canvasRef.current?.getSvg();
    if (!svg) return;
    setHistory((h) => {
      const trimmed = h.slice(0, histIdx + 1);
      trimmed.push(svg);
      const final = trimmed.length > MAX_HISTORY ? trimmed.slice(-MAX_HISTORY) : trimmed;
      setHistIdx(final.length - 1);
      return final;
    });
    refreshDrawLayers();
  }, [histIdx]);

  /** 刷新真图层列表 */
  const refreshDrawLayers = useCallback(() => {
    setTimeout(() => {
      const ls = canvasRef.current?.getLayers() || [];
      setDrawLayers(ls);
    }, 0);
  }, []);

  /** 选中变化 → 刷新属性面板 */
  const handleSelectionChange = () => {
    setTimeout(() => {
      const s = canvasRef.current?.getSelectedStyle();
      setSelectedStyle(s || null);
      setSelectedCount(canvasRef.current?.getSelectedCount() || 0);
      if (s?.tag === 'text') {
        setSidePanelOpen(true);
        setStyleCollapsed(false);
      }
    }, 0);
  };

  const handleAlign = (type: AlignType) => {
    canvasRef.current?.alignSelected(type);
  };

  const applyHistory = (idx: number) => {
    setHistIdx(idx);
    setSvgContent(history[idx]);
    setCanvasKey((k) => k + 1);
    setTimeout(() => {
      const ls = canvasRef.current?.getLayers() || [];
      setDrawLayers(ls);
    }, 50);
  };

  const undo = () => {
    if (histIdx <= 0) return;
    applyHistory(histIdx - 1);
  };

  const redo = () => {
    if (histIdx >= history.length - 1) return;
    applyHistory(histIdx + 1);
  };

  const clearCanvas = () => {
    try {
      localStorage.removeItem(CANVAS_DRAFT_KEY);
    } catch {}
    setDraftInfo(null);
    setSvgContent(EMPTY_SVG);
    setHistory([EMPTY_SVG]);
    setHistIdx(0);
    setCanvasKey((k) => k + 1);
  };

  /** 删除选中元素（由 DrawCanvas 暴露） */
  /** 点击外部关闭导入下拉 */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target as Node)) {
        setImportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /** 打开"我的文件"选择器 */
  const handleOpenFilePicker = async () => {
    setPickerOpen(true);
    setLoadingPicker(true);
    try {
      const files = await getMyFiles();
      setMyFiles(files.filter((f) => f.svgUrl && f.name.toLowerCase().endsWith('.svg')));
    } catch (err) {
      setMsg({ type: 'err', text: '加载文件列表失败' });
    } finally {
      setLoadingPicker(false);
    }
  };

  /** 从"我的文件"选一个导入 */
  const handlePickFromMine = async (f: FileItem) => {
    if (!f.svgUrl) return;
    try {
      const res = await fetch(assetUrl(f.svgUrl));
      const text = await res.text();
      setSvgContent(text);
      setCanvasKey((k) => k + 1);
      setPickerOpen(false);
      setMsg({ type: 'ok', text: '已导入：' + f.name });
    } catch (err) {
      setMsg({ type: 'err', text: '加载文件内容失败' });
    }
  };

  /** 导入 SVG 文件 */
  const handleImportSvg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await file.text();
      if (!text.includes('<svg')) {
        setMsg({ type: 'err', text: '不是有效的 SVG 文件' });
        return;
      }
      setSvgContent(text);
      setCanvasKey((k) => k + 1);
      setMsg({ type: 'ok', text: '已导入：' + file.name });
    } catch (err) {
      setMsg({ type: 'err', text: '导入失败：' + (err instanceof Error ? err.message : '未知错误') });
    }
  };

  const handleDeleteSelected = () => {
    canvasRef.current?.deleteSelected();
  };

  const handleSave = async () => {
    const svg = canvasRef.current?.getSvg();
    if (!svg) {
      setMsg({ type: 'err', text: '画布为空' });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const name = 'canvas-' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
      const result = await saveSvg(name, svg);
      try {
        localStorage.removeItem(CANVAS_DRAFT_KEY);
      } catch {}
      setDraftInfo(null);
      setMsg({ type: 'ok', text: '已保存：' + result.name });
      setTimeout(() => router.push('/my/files'), 1200);
    } catch (e) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!token) {
      setMsg({ type: 'err', text: '请先登录后再发布作品' });
      setTimeout(() => router.push('/login?redirect=' + encodeURIComponent('/tools/svg-canvas')), 1200);
      return;
    }
    const svg = canvasRef.current?.getSvg();
    if (!svg || svg === EMPTY_SVG || svg.trim() === '') {
      setMsg({ type: 'err', text: '画布为空，请先绘制内容' });
      return;
    }
    setPublishing(true);
    setMsg(null);
    try {
      const name = 'canvas-' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
      const result = await saveSvg(name, svg);
      try {
        localStorage.removeItem(CANVAS_DRAFT_KEY);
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
      setMsg({ type: 'err', text: e instanceof Error ? e.message : '保存失败' });
      setPublishing(false);
    }
  };

  /** 全局快捷键：Ctrl+Z/Y 撤销重做，Ctrl+C/V 复制粘贴 */
  const undoRedoRef = useRef({ undo: () => {}, redo: () => {} });
  undoRedoRef.current = { undo, redo };
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const active = (document.activeElement?.tagName || '').toLowerCase();
      if (active === 'input' || active === 'textarea') return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (!ctrl) return;
      const k = e.key.toLowerCase();
      if (k === 'z') {
        e.preventDefault();
        if (e.shiftKey) undoRedoRef.current.redo();
        else undoRedoRef.current.undo();
        return;
      }
      if (k === 'y') {
        e.preventDefault();
        undoRedoRef.current.redo();
        return;
      }
      if (k === 'c') {
        canvasRef.current?.copySelected();
        return;
      }
      if (k === 'v') {
        e.preventDefault();
        canvasRef.current?.pasteClipboard();
        return;
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
  const renderToolButton = ({ key, label, icon: Icon }: { key: DrawTool; label: string; icon: typeof MousePointer2 }) => (
    <button
      key={key}
      onClick={() => setTool(key)}
      // 【修复 2026-10-12】固定宽度 w-[80px]，切换工具不重排
      className={'w-[80px] px-2 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ' +
        (tool === key
          ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]'
          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10')}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen relative">
      <Header />

      <main className="relative z-10 px-6 pt-6 pb-8">
        {/* 标题栏 */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-2xl font-bold text-white">SVG 画板</h1>
          </div>
        </div>

        {draftInfo && (
          <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-xs text-white/90">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#f9cf00] shrink-0" />
              <span>
                检测到上次未保存的画板草稿（{new Date(draftInfo.updatedAt).toLocaleTimeString()}），是否恢复？
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={restoreDraft}
                className="px-3 py-1 rounded-lg bg-[#f9cf00] text-black font-semibold hover:bg-[#f9cf00]/90 transition-colors shadow-sm"
              >
                恢复草稿
              </button>
              <button
                onClick={discardDraft}
                className="px-2.5 py-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
              >
                丢弃
              </button>
            </div>
          </div>
        )}

        {forkInfo && (
          <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl bg-purple-500/10 border border-purple-500/30 text-xs text-purple-200">
            <div className="flex items-center gap-2">
              <GitFork className="w-4 h-4 text-purple-400 shrink-0" />
              <span>
                正在基于社区作品《<strong>{forkInfo.title}</strong>》进行二次创作。编辑完成后点击右上角发布作品将自动注明原作者出处并向其发送站内通知。
              </span>
            </div>
            <button
              onClick={() => setForkInfo(null)}
              className="px-2.5 py-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
            >
              取消关联
            </button>
          </div>
        )}

        {/* 工具栏（合并工具 + 操作） */}
        <div className="glass-card px-3 py-2.5 mb-3 flex items-center gap-2 flex-wrap relative z-30">
          {MAIN_TOOLS.map(renderToolButton)}

          {/* 图形下拉 */}
          <div className="relative">
            <button
              onClick={() => setShapeMenuOpen((v) => !v)}
              // 【修复 2026-10-12】固定宽度 w-[100px]，切换形状不重排
              className={"w-[100px] px-2 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors " + (tool === 'shape' ? "bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]" : "bg-white/5 border border-white/10 text-white/70 hover:bg-white/10")}
            >
              <ShapePreviewMini shapeKey={shapeKey} size={14} />
              <span className="truncate">
                {(() => {
                  const cur = SHAPE_CATEGORIES.flatMap((c) => c.shapes).find((s) => s.key === shapeKey);
                  return cur ? cur.label : '形状';
                })()}
              </span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>
            {shapeMenuOpen && (
              <div className="absolute top-full left-0 mt-1 z-[100] bg-[#15161a] rounded-lg shadow-2xl border border-white/10 py-2 w-[220px] max-h-[520px] overflow-y-auto">
                {SHAPE_CATEGORIES.map((cat) => (
                  <div key={cat.name} className="px-2 py-1.5 border-b border-white/10 last:border-b-0">
                    <div className="text-[11px] font-medium text-white/60 mb-2">{cat.name}</div>
                    <div className="flex flex-wrap gap-0">
                      {cat.shapes.map((s) => (
                        <button
                          key={s.key}
                          onClick={() => {
                            setTool('shape');
                            setShapeKey(s.key);
                            setShapeMenuOpen(false);
                          }}
                          className={"w-7 h-7 rounded-md flex items-center justify-center transition-colors border " + (shapeKey === s.key && tool === 'shape' ? "bg-[#f9cf00]/15 border-[#f9cf00]/60 text-[#f9cf00]" : "border-transparent text-white/60 hover:bg-white/10 hover:text-white/90")}
                          title={s.label}
                        >
                          <ShapePreviewMini shapeKey={s.key} />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <span className="w-px h-6 bg-white/10 mx-1" />

          <div className="relative" ref={importMenuRef}>
            <button
              onClick={() => setImportMenuOpen((v) => !v)}
              className="px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors flex items-center gap-1"
              title="导入 SVG"
            >
              <Upload className="w-3.5 h-3.5" />
              导入
              <ChevronDown className="w-3 h-3" />
            </button>
            {importMenuOpen && (
              <div className="absolute top-full left-0 mt-1 z-[100] bg-[#15161a] rounded-lg shadow-2xl border border-white/10 py-1 min-w-[160px]">
                <button
                  onClick={() => {
                    setImportMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5 text-left"
                >
                  <Upload className="w-3.5 h-3.5" />
                  从本地导入
                </button>
                <button
                  onClick={() => {
                    setImportMenuOpen(false);
                    handleOpenFilePicker();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5 text-left"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  从我的文件导入
                </button>
              </div>
            )}
          </div>

          <button
            onClick={undo}
            disabled={!canUndo}
            className="px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            title="撤销"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className="px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            title="重做"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleDeleteSelected}
            className="px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors flex items-center gap-1"
            title="删除选中（Delete）"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={clearCanvas}
            className="px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs hover:bg-red-500/20 transition-colors flex items-center gap-1"
            title="清空画布"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <span className="w-px h-6 bg-white/10 mx-1" />

          {/* 对齐与分布工具栏（支持框选/Shift多选对齐，单选时相对画布对齐） */}
          <div className="flex items-center gap-0.5 rounded-lg bg-white/[0.04] border border-white/10 px-1 py-0.5">
            {selectedCount > 1 && (
              <span className="px-1.5 text-[11px] font-medium text-[#38bdf8]">
                已选 {selectedCount}
              </span>
            )}
            <button
              onClick={() => handleAlign('left')}
              disabled={selectedCount === 0}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title={selectedCount > 1 ? '左对齐（多选图形）' : '左对齐到画布边缘'}
            >
              <AlignStartVertical className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleAlign('center-h')}
              disabled={selectedCount === 0}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title={selectedCount > 1 ? '水平居中对齐（多选图形）' : '水平居中到画布'}
            >
              <AlignCenterVertical className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleAlign('right')}
              disabled={selectedCount === 0}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title={selectedCount > 1 ? '右对齐（多选图形）' : '右对齐到画布边缘'}
            >
              <AlignEndVertical className="w-3.5 h-3.5" />
            </button>
            <span className="w-px h-4 bg-white/10 mx-0.5" />
            <button
              onClick={() => handleAlign('top')}
              disabled={selectedCount === 0}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title={selectedCount > 1 ? '顶对齐（多选图形）' : '顶对齐到画布边缘'}
            >
              <AlignStartHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleAlign('center-v')}
              disabled={selectedCount === 0}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title={selectedCount > 1 ? '垂直居中对齐（多选图形）' : '垂直居中到画布'}
            >
              <AlignCenterHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleAlign('bottom')}
              disabled={selectedCount === 0}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title={selectedCount > 1 ? '底对齐（多选图形）' : '底对齐到画布边缘'}
            >
              <AlignEndHorizontal className="w-3.5 h-3.5" />
            </button>
            <span className="w-px h-4 bg-white/10 mx-0.5" />
            <button
              onClick={() => handleAlign('dist-h')}
              disabled={selectedCount < 3}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="水平等距分布（需框选或 Shift 多选至少 3 个图形）"
            >
              <AlignHorizontalSpaceAround className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleAlign('dist-v')}
              disabled={selectedCount < 3}
              className="p-1.5 rounded text-white/70 hover:text-[#f9cf00] hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="垂直等距分布（需框选或 Shift 多选至少 3 个图形）"
            >
              <AlignVerticalSpaceAround className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1" />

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
                <Save className="w-3.5 h-3.5" /> 保存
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

        {/* 画布 + 侧拉面板 */}
        <div className="flex gap-3">
          <div className="relative flex-1 min-w-0">
            <DrawCanvas
              key={canvasKey}
              ref={canvasRef}
              initialSvg={svgContent}
              tool={tool}
              onShapeAdded={handleShapeAdded}
              onShapeModified={handleShapeModified}
              onLayersChange={setLayers}
              onSelectionChange={handleSelectionChange}
              shapeKey={shapeKey}
            />
            <button
              onClick={() => setSidePanelOpen((v) => !v)}
              className="absolute top-1/2 -translate-y-1/2 right-3 z-30 w-7 h-14 bg-white/[0.08] backdrop-blur-xl border border-white/15 rounded-l-lg flex items-center justify-center text-white/70 hover:text-[#f9cf00] hover:bg-white/[0.15] transition-all shadow-xl"
              title={sidePanelOpen ? '收起' : '展开图层/属性'}
            >
              {sidePanelOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {sidePanelOpen && (
            <div className="w-[320px] flex-shrink-0 flex flex-col gap-2 max-h-full overflow-y-auto">
              <div className="bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-xl p-3 max-h-[50vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-2">
                  <button
                    onClick={() => setLayersCollapsed((v) => !v)}
                    className="flex items-center gap-1 text-sm font-semibold text-white/90 hover:text-white"
                  >
                    <ChevronDown className={"w-3.5 h-3.5 transition-transform " + (layersCollapsed ? "-rotate-90" : "")} />
                    图层
                  </button>
                  <button
                    onClick={() => { canvasRef.current?.addLayer(); refreshDrawLayers(); }}
                    className="text-xs text-[#f9cf00]/80 hover:text-[#f9cf00] flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> 新建
                  </button>
                </div>
                {!layersCollapsed && (<>
                {drawLayers.length === 0 ? (
                  <p className="text-xs text-white/40 py-4 text-center">还没有图层</p>
                ) : (
                  <div className="space-y-1">
                    {drawLayers.map((l) => (
                      <div
                        key={l.id}
                        className={"flex items-center gap-1 px-1 rounded transition-colors " + (l.current ? "bg-[#f9cf00]/15 border-l-2 border-[#f9cf00]" : "border-l-2 border-transparent hover:bg-white/5")}
                      >
                        <button
                          onClick={() => { canvasRef.current?.setCurrentLayer(l.id); refreshDrawLayers(); }}
                          onDoubleClick={() => {
                            const name = window.prompt("重命名图层", l.name);
                            if (name && name.trim()) {
                              canvasRef.current?.renameLayer(l.id, name.trim());
                              refreshDrawLayers();
                            }
                          }}
                          className="flex-1 text-left px-2 py-1.5 text-xs truncate"
                          title="单击设为当前 · 双击重命名"
                        >
                          <span className={l.visible ? "text-white/80" : "text-white/30 line-through"}>{l.name}</span>
                          <span className="text-white/40 ml-1">({l.count})</span>
                        </button>
                        <button
                          onClick={() => { canvasRef.current?.setLayerVisible(l.id, !l.visible); refreshDrawLayers(); }}
                          className="p-0.5 text-white/40 hover:text-white/80"
                        >
                          {l.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                        <button
                          onClick={() => { canvasRef.current?.moveLayerUp(l.id); refreshDrawLayers(); }}
                          className="p-0.5 text-white/40 hover:text-white/80"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => { canvasRef.current?.moveLayerDown(l.id); refreshDrawLayers(); }}
                          className="p-0.5 text-white/40 hover:text-white/80"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => { canvasRef.current?.deleteLayer(l.id); refreshDrawLayers(); }}
                          className="p-0.5 text-red-400/70 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                </>)}
              </div>

              <div className="bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-xl p-3">
                <button
                  onClick={() => setStyleCollapsed((v) => !v)}
                  className="flex items-center gap-1 text-sm font-semibold text-white/90 hover:text-white mb-2"
                >
                  <ChevronDown className={"w-3.5 h-3.5 transition-transform " + (styleCollapsed ? "-rotate-90" : "")} />
                  属性
                </button>
                {!styleCollapsed && (selectedStyle ? (
                  <div className="space-y-4">
                    {/* ▼ 文字专属属性（当选中 <text> 元素时展示） */}
                    {selectedStyle.tag === 'text' && (
                      <div className="space-y-2.5 pb-3 border-b border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-[#f9cf00] uppercase tracking-wide">
                            文字内容与排版
                          </span>
                          <span className="text-[10px] text-white/40">双击画布文字也可编辑</span>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-white/60">文本内容</label>
                          <input
                            type="text"
                            value={selectedStyle.text ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              canvasRef.current?.setSelectedTextProps({ text: val });
                              setSelectedStyle({ ...selectedStyle, text: val });
                            }}
                            placeholder="输入文字内容..."
                            className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white/5 border border-white/15 text-white focus:border-[#f9cf00] outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-white/60 w-12 shrink-0">字号</span>
                          <input
                            type="range"
                            min="12"
                            max="120"
                            step="1"
                            value={selectedStyle.fontSize ?? 28}
                            onChange={(e) => {
                              const fs = parseInt(e.target.value, 10);
                              canvasRef.current?.setSelectedTextProps({ fontSize: fs });
                              setSelectedStyle({ ...selectedStyle, fontSize: fs });
                            }}
                            className="flex-1 accent-[#f9cf00]"
                          />
                          <input
                            type="number"
                            min="8"
                            max="240"
                            value={selectedStyle.fontSize ?? 28}
                            onChange={(e) => {
                              const fs = parseInt(e.target.value, 10) || 28;
                              canvasRef.current?.setSelectedTextProps({ fontSize: fs });
                              setSelectedStyle({ ...selectedStyle, fontSize: fs });
                            }}
                            className="w-14 px-1.5 py-1 rounded text-xs bg-white/5 border border-white/15 text-white text-center font-mono"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-white/60 w-12 shrink-0">字重</span>
                          <div className="grid grid-cols-4 gap-1 flex-1">
                            {[
                              { key: 'light', label: '细体' },
                              { key: 'normal', label: '常规' },
                              { key: 'medium', label: '中黑' },
                              { key: 'bold', label: '特粗' },
                            ].map((fw) => (
                              <button
                                key={fw.key}
                                onClick={() => {
                                  canvasRef.current?.setSelectedTextProps({ fontWeight: fw.key });
                                  const refreshed = canvasRef.current?.getSelectedStyle();
                                  setSelectedStyle(refreshed || { ...selectedStyle, fontWeight: fw.key });
                                }}
                                className={
                                  'py-1 rounded text-xs border transition-colors ' +
                                  ((selectedStyle.fontWeight || 'normal') === fw.key
                                    ? 'bg-[#f9cf00]/20 border-[#f9cf00] text-[#f9cf00] font-semibold'
                                    : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10')
                                }
                              >
                                {fw.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-white/60 w-12 shrink-0">字体</span>
                          <select
                            value={
                              selectedStyle.fontFamily ||
                              "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif"
                            }
                            onChange={(e) => {
                              const ff = e.target.value;
                              canvasRef.current?.setSelectedTextProps({ fontFamily: ff });
                              setSelectedStyle({ ...selectedStyle, fontFamily: ff });
                            }}
                            className="flex-1 px-2 py-1.5 rounded text-xs bg-[#15161a] border border-white/15 text-white/90 outline-none"
                          >
                            <option value="'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif">
                              现代黑体 (无衬线 PingFang)
                            </option>
                            <option value="'Songti SC', 'STSong', 'SimSun', Georgia, serif">
                              经典宋体 (衬线体 Songti)
                            </option>
                            <option value="'VG-KaiTi', 'Kaiti SC', 'STKaiti', 'KaiTi', cursive">
                              正宗楷体 (书法楷书 KaiTi)
                            </option>
                            <option value="'VG-Weibei', 'Weibei SC', serif">
                              碑刻魏碑体 (苍劲书法 Weibei)
                            </option>
                            <option value="'VG-Wawa', 'Wawa SC', cursive">
                              手写娃娃体 (趣味手写 Wawa)
                            </option>
                            <option value="'Hiragino Maru Gothic ProN', 'Yuanti SC', 'STYuanti', 'YouYuan', sans-serif">
                              圆润圆体 (幼圆 Maru)
                            </option>
                            <option value="'SF Mono', 'Menlo', 'Monaco', 'Courier New', monospace">
                              等宽代码体 (Monospace)
                            </option>
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-white/60 w-12 shrink-0">字形</span>
                          <button
                            onClick={() => {
                              const nextStyle = selectedStyle.fontStyle === 'italic' ? 'normal' : 'italic';
                              canvasRef.current?.setSelectedTextProps({ fontStyle: nextStyle });
                              setSelectedStyle({ ...selectedStyle, fontStyle: nextStyle });
                            }}
                            className={
                              'px-2.5 py-1 rounded text-xs border transition-colors italic ' +
                              (selectedStyle.fontStyle === 'italic'
                                ? 'bg-[#f9cf00]/20 border-[#f9cf00] text-[#f9cf00] font-semibold'
                                : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10')
                            }
                          >
                            I 斜体
                          </button>
                          <span className="text-xs text-white/60 ml-1 shrink-0">字距</span>
                          <input
                            type="range"
                            min="0"
                            max="24"
                            step="1"
                            value={selectedStyle.letterSpacing ?? 0}
                            onChange={(e) => {
                              const ls = parseInt(e.target.value, 10) || 0;
                              canvasRef.current?.setSelectedTextProps({ letterSpacing: ls });
                              setSelectedStyle({ ...selectedStyle, letterSpacing: ls });
                            }}
                            className="flex-1 accent-[#f9cf00]"
                          />
                          <span className="text-xs text-white/70 w-7 text-right font-mono">
                            {selectedStyle.letterSpacing ?? 0}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* ▼ 填充 */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-medium text-white/60 uppercase tracking-wide">填充</div>
                      <div className="flex flex-col gap-1.5 text-xs">
                        <label className="flex items-center gap-1.5 cursor-pointer text-white/80 hover:text-white">
                          <input
                            type="radio"
                            name="fill-mode"
                            checked={selectedStyle.fill === 'none'}
                            onChange={() => {
                              canvasRef.current?.setSelectedFill('none');
                              setSelectedStyle({ ...selectedStyle, fill: 'none' });
                            }}
                            className="accent-[#f9cf00]"
                          />
                          无填充
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-white/80 hover:text-white">
                          <input
                            type="radio"
                            name="fill-mode"
                            checked={selectedStyle.fill !== 'none'}
                            onChange={() => {
                              const c = selectedStyle.fill === 'none' ? '#ffffff' : selectedStyle.fill;
                              canvasRef.current?.setSelectedFill(c);
                              setSelectedStyle({ ...selectedStyle, fill: c });
                            }}
                            className="accent-[#f9cf00]"
                          />
                          纯色填充
                        </label>
                      </div>
                      {selectedStyle.fill !== 'none' && (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white/60 w-12 shrink-0">颜色</span>
                            <input
                              type="color"
                              value={selectedStyle.fill}
                              onChange={(e) => {
                                canvasRef.current?.setSelectedFill(e.target.value);
                                setSelectedStyle({ ...selectedStyle, fill: e.target.value });
                              }}
                              className="w-7 h-7 rounded cursor-pointer bg-transparent border border-white/15 shrink-0"
                            />
                            <input
                              type="text"
                              value={selectedStyle.fill.toUpperCase()}
                              onChange={(e) => {
                                const v = e.target.value.trim();
                                if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
                                  canvasRef.current?.setSelectedFill(v);
                                  setSelectedStyle({ ...selectedStyle, fill: v });
                                }
                              }}
                              className="flex-1 min-w-0 px-2 py-1 rounded text-xs bg-white/5 border border-white/15 text-white/70 font-mono"
                              placeholder="#FFFFFF"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white/60 w-12 shrink-0">透明度</span>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="1"
                              value={Math.round((1 - (selectedStyle.fillOpacity ?? 1)) * 100)}
                              onChange={(e) => {
                                const trans = parseInt(e.target.value, 10);
                                const v = Math.max(0, Math.min(1, (100 - trans) / 100));
                                canvasRef.current?.setSelectedFillOpacity(v);
                                setSelectedStyle({ ...selectedStyle, fillOpacity: v });
                              }}
                              className="flex-1 accent-[#f9cf00]"
                            />
                            <span className="text-xs text-white/70 w-10 text-right shrink-0">{Math.round((1 - (selectedStyle.fillOpacity ?? 1)) * 100)}%</span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* ▼ 线条 */}
                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <div className="text-[11px] font-medium text-white/60 uppercase tracking-wide">线条</div>
                      <div className="flex flex-col gap-1.5 text-xs">
                        <label className="flex items-center gap-1.5 cursor-pointer text-white/80 hover:text-white">
                          <input
                            type="radio"
                            name="stroke-mode"
                            checked={selectedStyle.stroke === 'none'}
                            onChange={() => {
                              canvasRef.current?.setSelectedStroke('none');
                              setSelectedStyle({ ...selectedStyle, stroke: 'none' });
                            }}
                            className="accent-[#f9cf00]"
                          />
                          无线条
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-white/80 hover:text-white">
                          <input
                            type="radio"
                            name="stroke-mode"
                            checked={selectedStyle.stroke !== 'none' && !selectedStyle.strokeDasharray}
                            onChange={() => {
                              const c = selectedStyle.stroke === 'none' ? '#333333' : selectedStyle.stroke;
                              canvasRef.current?.setSelectedStroke(c);
                              canvasRef.current?.setSelectedDash(false);
                              setSelectedStyle({ ...selectedStyle, stroke: c, strokeDasharray: '' });
                            }}
                            className="accent-[#f9cf00]"
                          />
                          实线
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer text-white/80 hover:text-white">
                          <input
                            type="radio"
                            name="stroke-mode"
                            checked={selectedStyle.stroke !== 'none' && !!selectedStyle.strokeDasharray}
                            onChange={() => {
                              const c = selectedStyle.stroke === 'none' ? '#333333' : selectedStyle.stroke;
                              canvasRef.current?.setSelectedStroke(c);
                              canvasRef.current?.setSelectedDash(true);
                              setSelectedStyle({ ...selectedStyle, stroke: c, strokeDasharray: '6 4' });
                            }}
                            className="accent-[#f9cf00]"
                          />
                          虚线
                        </label>
                      </div>
                      {selectedStyle.stroke !== 'none' && (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white/60 w-12 shrink-0">颜色</span>
                            <input
                              type="color"
                              value={selectedStyle.stroke}
                              onChange={(e) => {
                                canvasRef.current?.setSelectedStroke(e.target.value);
                                setSelectedStyle({ ...selectedStyle, stroke: e.target.value });
                              }}
                              className="w-7 h-7 rounded cursor-pointer bg-transparent border border-white/15 shrink-0"
                            />
                            <input
                              type="text"
                              value={selectedStyle.stroke.toUpperCase()}
                              onChange={(e) => {
                                const v = e.target.value.trim();
                                if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
                                  canvasRef.current?.setSelectedStroke(v);
                                  setSelectedStyle({ ...selectedStyle, stroke: v });
                                }
                              }}
                              className="flex-1 min-w-0 px-2 py-1 rounded text-xs bg-white/5 border border-white/15 text-white/70 font-mono"
                              placeholder="#333333"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white/60 w-12 shrink-0">透明度</span>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="1"
                              value={Math.round((1 - (selectedStyle.strokeOpacity ?? 1)) * 100)}
                              onChange={(e) => {
                                const trans = parseInt(e.target.value, 10);
                                const v = Math.max(0, Math.min(1, (100 - trans) / 100));
                                canvasRef.current?.setSelectedStrokeOpacity(v);
                                setSelectedStyle({ ...selectedStyle, strokeOpacity: v });
                              }}
                              className="flex-1 accent-[#f9cf00]"
                            />
                            <span className="text-xs text-white/70 w-10 text-right shrink-0">{Math.round((1 - (selectedStyle.strokeOpacity ?? 1)) * 100)}%</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white/60 w-12 shrink-0">宽度</span>
                            <input
                              type="range"
                              min="0.5"
                              max="7.5"
                              step="0.5"
                              value={selectedStyle.strokeWidth}
                              onChange={(e) => {
                                const w = parseFloat(e.target.value);
                                canvasRef.current?.setSelectedStrokeWidth(w);
                                setSelectedStyle({ ...selectedStyle, strokeWidth: w });
                              }}
                              className="flex-1 accent-[#f9cf00]"
                            />
                            <span className="text-xs text-white/70 w-10 text-right shrink-0">{selectedStyle.strokeWidth}</span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* ▼ 前后叠放次序（层级） */}
                    <div className="border-t border-white/10 pt-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-medium text-white/60 uppercase tracking-wide">
                          前后叠放次序
                        </span>
                        <span className="text-[11px] font-mono text-[#f9cf00]">
                          第 {selectedStyle.stackIndex ?? 1} / {selectedStyle.stackTotal ?? 1} 层
                        </span>
                      </div>
                      <p className="text-[10px] text-white/40 mb-2">
                        当多个图形重叠且设置了填充色时，控制谁在上方遮挡谁（层数越大越靠前）
                      </p>
                      <div className="grid grid-cols-4 gap-1">
                        <button
                          onClick={() => canvasRef.current?.bringToFront()}
                          disabled={(selectedStyle.stackIndex ?? 1) >= (selectedStyle.stackTotal ?? 1)}
                          className="py-1 rounded text-xs bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                          title="移到最顶层（遮挡其它所有图形）"
                        >
                          <ChevronUp className="w-3 h-3" /> 置顶
                        </button>
                        <button
                          onClick={() => canvasRef.current?.raiseSelected()}
                          disabled={(selectedStyle.stackIndex ?? 1) >= (selectedStyle.stackTotal ?? 1)}
                          className="py-1 rounded text-xs bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                          title="往前上移一层"
                        >
                          <ArrowUp className="w-3 h-3" /> 上移
                        </button>
                        <button
                          onClick={() => canvasRef.current?.lowerSelected()}
                          disabled={(selectedStyle.stackIndex ?? 1) <= 1}
                          className="py-1 rounded text-xs bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                          title="往后下移一层"
                        >
                          <ArrowDown className="w-3 h-3" /> 下移
                        </button>
                        <button
                          onClick={() => canvasRef.current?.sendToBack()}
                          disabled={(selectedStyle.stackIndex ?? 1) <= 1}
                          className="py-1 rounded text-xs bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-0.5"
                          title="移到最底层（被其它图形遮挡）"
                        >
                          <ChevronDown className="w-3 h-3" /> 置底
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-white/70 py-2 text-center">请先选中一个元素</p>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>


      <SvgCodeDrawer
        open={codeDrawerOpen}
        onClose={() => setCodeDrawerOpen(false)}
        getSvgCode={() => canvasRef.current?.getSvg() || svgContent}
        syncTrigger={history[histIdx]}
        onApplySvgCode={(newSvg) => {
          setSvgContent(newSvg);
          canvasRef.current?.loadSvg(newSvg);
          setHistory((h) => {
            const trimmed = h.slice(0, histIdx + 1);
            trimmed.push(newSvg);
            const final = trimmed.length > MAX_HISTORY ? trimmed.slice(-MAX_HISTORY) : trimmed;
            setHistIdx(final.length - 1);
            return final;
          });
          refreshDrawLayers();
        }}
        title="SVG 画板源码实时查看与编辑"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        style={{ display: 'none' }}
        onChange={handleImportSvg}
      />

      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-semibold text-white">选择要导入的 SVG</h3>
              <button
                onClick={() => setPickerOpen(false)}
                className="p-1 rounded text-white/50 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {loadingPicker ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 text-[#f9cf00] animate-spin" />
                </div>
              ) : myFiles.length === 0 ? (
                <div className="text-center py-12 text-white/50 text-sm">还没有 SVG 文件</div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {myFiles.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => handlePickFromMine(f)}
                      className="group p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#f9cf00]/50 transition-all text-left"
                    >
                      <div className="aspect-square rounded-lg bg-black/40 mb-2 overflow-hidden flex items-center justify-center">
                        {f.svgUrl ? (
                          <img
                            src={assetUrl(f.svgUrl)}
                            alt={f.name}
                            className="w-full h-full object-contain p-2"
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
      )}

      {msg && (
        <div
          className={"fixed bottom-6 right-6 px-4 py-3 rounded-lg text-sm shadow-2xl z-50 " +
            (msg.type === "ok"
              ? "bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]"
              : "bg-red-500/15 border border-red-500/50 text-red-400")}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}

/** 形状预览小图标 */
function ShapePreviewMini({ shapeKey, size = 16 }: { shapeKey: string; size?: number }) {
  const def = SHAPE_CATEGORIES.flatMap((c) => c.shapes).find((s) => s.key === shapeKey);
  if (!def) return <Square className="w-3 h-3" />;
  const { tag, attrs } = def.generate(size, size);
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' as const };
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
      {tag === 'rect' && <rect x={attrs.x} y={attrs.y} width={attrs.width} height={attrs.height} rx={attrs.rx} {...common} />}
      {tag === 'circle' && <circle cx={attrs.cx} cy={attrs.cy} r={attrs.r} {...common} />}
      {tag === 'ellipse' && <ellipse cx={attrs.cx} cy={attrs.cy} rx={attrs.rx} ry={attrs.ry} {...common} />}
      {tag === 'line' && <line x1={attrs.x1} y1={attrs.y1} x2={attrs.x2} y2={attrs.y2} {...common} />}
      {tag === 'polygon' && <polygon points={attrs.points} {...common} />}
      {tag === 'path' && <path d={attrs.d} {...common} />}
    </svg>
  );
}
