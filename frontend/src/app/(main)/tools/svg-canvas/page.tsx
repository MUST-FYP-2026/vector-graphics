'use client';

/**
 * SVG 画板。
 *
 * 从零创建 SVG，支持绘制基本图形（圆 / 椭圆 / 矩形 / 线 / 多边形 / 画笔）。
 * 与「SVG 编辑器」区分：编辑器针对已有文件改形状，画板针对从零创建。
 */

import { useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import {
  DrawCanvas,
  CANVAS_W,
  CANVAS_H,
  type DrawTool,
  type DrawCanvasHandle,
  type NewShape,
} from '@/components/svg-canvas/draw-canvas';
import { saveSvg } from '@/lib/api/files';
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
} from 'lucide-react';

const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + CANVAS_W + ' ' + CANVAS_H + '" width="' + CANVAS_W + '" height="' + CANVAS_H + '"></svg>';

const MAIN_TOOLS: { key: DrawTool; label: string; icon: typeof MousePointer2 }[] = [
  { key: 'select', label: '选择', icon: MousePointer2 },
  { key: 'pencil', label: '画笔', icon: Pencil },
];

const SHAPE_TOOLS: { key: DrawTool; label: string; icon: typeof MousePointer2 }[] = [
  { key: 'circle', label: '圆', icon: Circle },
  { key: 'rect', label: '矩形', icon: Square },
  { key: 'line', label: '直线', icon: Minus },
  { key: 'polygon', label: '多边形', icon: Hexagon },
];

const MAX_HISTORY = 50;

export default function SvgCanvasPage() {
  const router = useRouter();
  const canvasRef = useRef<DrawCanvasHandle>(null);
  const [tool, setTool] = useState<DrawTool>('circle');
  const [svgContent, setSvgContent] = useState<string>(EMPTY_SVG);
  const [canvasKey, setCanvasKey] = useState(0);
  const [history, setHistory] = useState<string[]>([EMPTY_SVG]);
  const [histIdx, setHistIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  /** 图层列表（由 DrawCanvas 推送） */
  const [layers, setLayers] = useState<{ id: number; tag: string; label: string; visible: boolean }[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<number | null>(null);
  /** 真图层列表（由 DrawCanvas.getLayers 提供） */
  const [drawLayers, setDrawLayers] = useState<{ id: number; name: string; count: number; visible: boolean; current: boolean }[]>([]);
  /** 选中元素的当前样式 */
  const [selectedStyle, setSelectedStyle] = useState<{ fill: string; stroke: string; strokeWidth: number } | null>(null);
  /** 右侧浮动面板显示开关 */
  /** 右侧面板开关 */
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  /** 图形下拉菜单开关 */
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;

  const handleShapeAdded = useCallback((_shape: NewShape) => {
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
    }, 0);
  };

  const applyHistory = (idx: number) => {
    setHistIdx(idx);
    setSvgContent(history[idx]);
    setCanvasKey((k) => k + 1);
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
    setSvgContent(EMPTY_SVG);
    setHistory([EMPTY_SVG]);
    setHistIdx(0);
    setCanvasKey((k) => k + 1);
  };

  /** 删除选中元素（由 DrawCanvas 暴露） */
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
      setMsg({ type: 'ok', text: '已保存：' + result.name });
      setTimeout(() => router.push('/my/files'), 1200);
    } catch (e) {
      setMsg({ type: 'err', text: e instanceof Error ? e.message : '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  const renderToolButton = ({ key, label, icon: Icon }: { key: DrawTool; label: string; icon: typeof MousePointer2 }) => (
    <button
      key={key}
      onClick={() => setTool(key)}
      className={'px-4 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ' +
        (tool === key
          ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]'
          : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10')}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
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
        {/* 工具栏（合并工具 + 操作） */}
        <div className="glass-card px-3 py-2.5 mb-3 flex items-center gap-2 flex-wrap relative z-30">
          {MAIN_TOOLS.map(renderToolButton)}

          {/* 图形下拉 */}
          <div className="relative">
            {(() => {
              const cur = SHAPE_TOOLS.find((t) => t.key === tool);
              const CurIcon = cur ? cur.icon : Square;
              const curLabel = cur ? cur.label : "图形";
              return (
                <button
                  onClick={() => setShapeMenuOpen((v) => !v)}
                  className={"px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-colors " + (cur ? "bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]" : "bg-white/5 border border-white/10 text-white/70 hover:bg-white/10")}
                >
                  <CurIcon className="w-3.5 h-3.5" />
                  {curLabel}
                  <ChevronDown className="w-3 h-3" />
                </button>
              );
            })()}
            {shapeMenuOpen && (
              <div className="absolute top-full left-0 mt-1 z-[100] bg-white rounded-lg shadow-2xl border border-gray-200 py-1 min-w-[120px]">
                {SHAPE_TOOLS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    onClick={() => { setTool(key); setShapeMenuOpen(false); }}
                    className={"w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors " + (tool === key ? "bg-amber-50 text-amber-600" : "text-gray-700 hover:bg-gray-50")}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {renderToolButton({ key: "text", label: "文字", icon: Type })}

          <span className="w-px h-6 bg-white/10 mx-1" />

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

          <div className="flex-1" />

          <button
            onClick={handleSave}
            disabled={saving}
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
            <div className="w-[320px] flex-shrink-0 bg-white/[0.04] backdrop-blur-xl border border-white/10 rounded-xl overflow-hidden flex flex-col">
              <div className="flex-1 overflow-y-auto p-3 border-b border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-white/80">图层</h3>
                  <button
                    onClick={() => { canvasRef.current?.addLayer(); refreshDrawLayers(); }}
                    className="text-xs text-[#f9cf00]/80 hover:text-[#f9cf00] flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" /> 新建
                  </button>
                </div>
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
              </div>

              <div className="p-3">
                <h3 className="text-sm font-semibold text-white/80 mb-2">属性</h3>
                {selectedStyle ? (
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] text-white/40 block mb-1">填充色</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={selectedStyle.fill === "none" ? "#ffffff" : selectedStyle.fill}
                          onChange={(e) => {
                            canvasRef.current?.setSelectedFill(e.target.value);
                            setSelectedStyle({ ...selectedStyle, fill: e.target.value });
                          }}
                          className="w-8 h-8 rounded cursor-pointer bg-transparent border border-white/15"
                        />
                        <button
                          onClick={() => {
                            canvasRef.current?.setSelectedFill("none");
                            setSelectedStyle({ ...selectedStyle, fill: "none" });
                          }}
                          className="flex-1 py-1 rounded text-xs bg-white/5 border border-white/10 text-white/60 hover:bg-white/10"
                        >
                          无填充
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-white/40 block mb-1">描边色</label>
                      <input
                        type="color"
                        value={selectedStyle.stroke}
                        onChange={(e) => {
                          canvasRef.current?.setSelectedStroke(e.target.value);
                          setSelectedStyle({ ...selectedStyle, stroke: e.target.value });
                        }}
                        className="w-8 h-8 rounded cursor-pointer bg-transparent border border-white/15"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-white/40 block mb-1">线宽 {selectedStyle.strokeWidth}</label>
                      <input
                        type="range" min="1" max="20" step="1"
                        value={selectedStyle.strokeWidth}
                        onChange={(e) => {
                          const w = parseInt(e.target.value, 10);
                          canvasRef.current?.setSelectedStrokeWidth(w);
                          setSelectedStyle({ ...selectedStyle, strokeWidth: w });
                        }}
                        className="w-full accent-[#f9cf00]"
                      />
                    </div>
                    <div className="border-t border-white/10 pt-3">
                      <label className="text-[10px] text-white/40 block mb-1">层级</label>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => canvasRef.current?.raiseSelected()}
                          className="flex-1 py-1 rounded text-xs bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 flex items-center justify-center gap-1"
                        >
                          <ArrowUp className="w-3 h-3" /> 上移
                        </button>
                        <button
                          onClick={() => canvasRef.current?.lowerSelected()}
                          className="flex-1 py-1 rounded text-xs bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 flex items-center justify-center gap-1"
                        >
                          <ArrowDown className="w-3 h-3" /> 下移
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-white/40 py-2 text-center">请先选中一个元素</p>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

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
