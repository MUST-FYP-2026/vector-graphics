'use client';

/**
 * 2D 场景合成工作台（/tools/scene-composer）。
 *
 * 对应课程 Deliverable d)：二维场景合成
 * 1. 视觉场景合成：内置 4 大类矢量素材库 + 导入「我的文件」/ 本地 SVG 自由拼装 + 渐变/天空背景预设
 * 2. 文本场景合成：自然语言提示词驱动自动生成远中近景多层次 2D 矢量场景
 * 3. 场景元素布局：画布交互拖拽/四角缩放/旋转、多选对齐与等距分布、智能构图排版、图层遮挡编排
 */

import React, { useState, useRef, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { useAuthStore } from '@/stores/auth-store';
import { saveSvg, getMyFiles } from '@/lib/api/files';
import { assetUrl } from '@/lib/api/client';
import { toast } from '@/lib/toast-store';
import type { FileItem } from '@/types/api';
import {
  SCENE_ASSETS,
  ASSET_CATEGORIES,
  SCENE_BG_PRESETS,
  SCENE_CANVAS_PRESETS,
  SCENE_PRESET_TEMPLATES,
  generateSceneFromPrompt,
  composeSceneToSvgString,
  renderActorSvgInner,
  type SceneActor,
  type SceneAssetTemplate,
  type SceneBackgroundPreset,
} from '@/lib/scene-assets';
import {
  Sparkles,
  Layers,
  Palette,
  Upload,
  FolderOpen,
  Download,
  FileImage,
  Save,
  Share2,
  Undo2,
  Redo2,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Columns,
  Rows,
  Grid,
  FlipHorizontal,
  FlipVertical,
  RotateCw,
  Wand2,
  Code2,
  Plus,
  Loader2,
  X,
  Check,
  ZoomIn,
  ZoomOut,
  Maximize2,
  LayoutTemplate,
} from 'lucide-react';

const SCENE_DRAFT_KEY = 'vg_scene_composer_draft_v1';
const MAX_HISTORY = 40;

interface SceneSnapshot {
  canvasWidth: number;
  canvasHeight: number;
  bg: SceneBackgroundPreset;
  actors: SceneActor[];
}

export default function SceneComposerPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0d0e11] text-white flex items-center justify-center">加载中...</div>}>
      <SceneComposerContent />
    </Suspense>
  );
}

function SceneComposerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const forkPostId = searchParams.get('forkPostId');
  const forkFileUrl = searchParams.get('fileUrl');
  const forkPostTitle = searchParams.get('postTitle');
  const token = useAuthStore((s) => s.token);

  // ==================== 画布尺寸与背景状态 ====================
  const [canvasWidth, setCanvasWidth] = useState(1200);
  const [canvasHeight, setCanvasHeight] = useState(800);
  const [bg, setBg] = useState<SceneBackgroundPreset>(SCENE_BG_PRESETS[0]);

  // ==================== 演员列表与选中状态 ====================
  const [actors, setActors] = useState<SceneActor[]>(() => {
    const preset = SCENE_PRESET_TEMPLATES[0];
    return preset.actors.map((a, idx) => ({
      ...a,
      id: `init-actor-${idx}`,
    }));
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // ==================== 历史记录（Undo / Redo） ====================
  const [history, setHistory] = useState<SceneSnapshot[]>([]);
  const [histIdx, setHistIdx] = useState(-1);

  // ==================== 视图缩放与辅助网格 ====================
  const [zoom, setZoom] = useState(0.75);
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(false);

  // ==================== 左侧栏 Tab 与文本合成状态 ====================
  const [leftTab, setLeftTab] = useState<'prompt' | 'assets' | 'import' | 'bg'>('prompt');
  const [assetCategory, setAssetCategory] = useState<SceneAssetTemplate['category']>('nature');
  const [promptInput, setPromptInput] = useState('夕阳落日下的连绵山峦、苍翠草坡、热气球与飞鸟群');
  const [sceneTitle, setSceneTitle] = useState('落日山谷与热气球');

  // ==================== 导入与源码弹窗 ====================
  const [myFiles, setMyFiles] = useState<FileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [draftBanner, setDraftBanner] = useState<SceneSnapshot | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const svgStageRef = useRef<SVGSVGElement>(null);

  // ==================== 拖拽/缩放/旋转交互 Ref ====================
  const dragStateRef = useRef<{
    mode: 'move' | 'resize-nw' | 'resize-ne' | 'resize-se' | 'resize-sw' | 'rotate';
    actorId: string;
    startClientX: number;
    startClientY: number;
    initialActor: SceneActor;
    initialSelectedActors: Map<string, { x: number; y: number }>;
    modified: boolean;
  } | null>(null);

  // 压入历史栈
  const pushHistory = useCallback(
    (nextActors: SceneActor[], nextBg = bg, nextW = canvasWidth, nextH = canvasHeight) => {
      const snap: SceneSnapshot = {
        canvasWidth: nextW,
        canvasHeight: nextH,
        bg: { ...nextBg },
        actors: nextActors.map((a) => ({ ...a })),
      };
      setHistory((prev) => {
        const sliced = prev.slice(0, histIdx + 1);
        sliced.push(snap);
        const final = sliced.length > MAX_HISTORY ? sliced.slice(-MAX_HISTORY) : sliced;
        setHistIdx(final.length - 1);
        return final;
      });
    },
    [bg, canvasWidth, canvasHeight, histIdx]
  );

  // 初始化首帧历史与草稿检测
  useEffect(() => {
    setHistory([
      {
        canvasWidth: 1200,
        canvasHeight: 800,
        bg: SCENE_BG_PRESETS[0],
        actors: actors.map((a) => ({ ...a })),
      },
    ]);
    setHistIdx(0);

    try {
      const raw = localStorage.getItem(SCENE_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SceneSnapshot & { updatedAt?: number };
        if (parsed?.actors && Array.isArray(parsed.actors) && parsed.actors.length > 0) {
          setDraftBanner(parsed);
        }
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 自动保存草稿
  useEffect(() => {
    if (histIdx <= 0) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          SCENE_DRAFT_KEY,
          JSON.stringify({
            canvasWidth,
            canvasHeight,
            bg,
            actors,
            updatedAt: Date.now(),
          })
        );
      } catch {}
    }, 1000);
    return () => clearTimeout(timer);
  }, [actors, bg, canvasWidth, canvasHeight, histIdx]);

  // 撤销 / 重做
  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;

  const handleUndo = useCallback(() => {
    if (histIdx <= 0) return;
    const target = history[histIdx - 1];
    setHistIdx(histIdx - 1);
    setCanvasWidth(target.canvasWidth);
    setCanvasHeight(target.canvasHeight);
    setBg(target.bg);
    setActors(target.actors.map((a) => ({ ...a })));
  }, [history, histIdx]);

  const handleRedo = useCallback(() => {
    if (histIdx >= history.length - 1) return;
    const target = history[histIdx + 1];
    setHistIdx(histIdx + 1);
    setCanvasWidth(target.canvasWidth);
    setCanvasHeight(target.canvasHeight);
    setBg(target.bg);
    setActors(target.actors.map((a) => ({ ...a })));
  }, [history, histIdx]);

  // 当前主选中演员
  const selectedActor = useMemo(() => {
    if (selectedIds.length === 0) return null;
    return actors.find((a) => a.id === selectedIds[selectedIds.length - 1]) || null;
  }, [actors, selectedIds]);

  // ==================== 文本生成场景与模板应用 ====================
  const handleGenerateFromPrompt = () => {
    const q = promptInput.trim();
    if (!q) {
      toast.error('请输入场景描述提示词');
      return;
    }
    const result = generateSceneFromPrompt(q, canvasWidth, canvasHeight);
    const matchedBg = SCENE_BG_PRESETS.find((b) => b.key === result.bgKey) || SCENE_BG_PRESETS[0];
    setBg(matchedBg);
    setActors(result.actors);
    setSelectedIds([]);
    pushHistory(result.actors, matchedBg, canvasWidth, canvasHeight);
    toast.success(`已根据描述合成包含 ${result.actors.length} 个图层元素的 2D 场景`);
  };

  const handleApplyPresetTemplate = (tplKey: string) => {
    const tpl = SCENE_PRESET_TEMPLATES.find((t) => t.key === tplKey);
    if (!tpl) return;
    const matchedBg = SCENE_BG_PRESETS.find((b) => b.key === tpl.bgKey) || SCENE_BG_PRESETS[0];
    const now = Date.now();
    const nextActors: SceneActor[] = tpl.actors.map((a, idx) => ({
      ...a,
      id: `tpl-${now}-${idx}`,
    }));
    setPromptInput(tpl.prompt);
    setSceneTitle(tpl.name);
    setBg(matchedBg);
    setActors(nextActors);
    setSelectedIds([]);
    pushHistory(nextActors, matchedBg, canvasWidth, canvasHeight);
    toast.success(`已载入场景预设「${tpl.name}」`);
  };

  // ==================== 添加素材或导入 SVG ====================
  const handleAddAsset = (asset: SceneAssetTemplate) => {
    const id = `actor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    // 添加到画布中央偏随机位置，避免完全重叠
    const offset = (actors.length % 5) * 24 - 48;
    const newActor: SceneActor = {
      id,
      name: asset.name,
      assetKey: asset.key,
      x: Math.round((canvasWidth - asset.defaultWidth) / 2 + offset),
      y: Math.round((canvasHeight - asset.defaultHeight) / 2 + offset),
      width: asset.defaultWidth,
      height: asset.defaultHeight,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      viewBox: asset.viewBox,
      svgInner: asset.svgInner,
      customText: asset.svgInner.includes('{{TEXT}}') ? '2D Vector Scene' : undefined,
    };
    const next = [...actors, newActor];
    setActors(next);
    setSelectedIds([id]);
    pushHistory(next);
  };

  /** 解析外部 SVG 文本并作为独立演员加入场景 */
  const addExternalSvgAsActor = (svgText: string, labelName: string) => {
    if (!svgText.includes('<svg')) {
      toast.error('不是有效的 SVG 文件内容');
      return;
    }
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) {
      toast.error('解析 SVG 节点失败');
      return;
    }
    let viewBox = svgEl.getAttribute('viewBox') || '';
    const wAttr = parseFloat(svgEl.getAttribute('width') || '240') || 240;
    const hAttr = parseFloat(svgEl.getAttribute('height') || '240') || 240;
    if (!viewBox) {
      viewBox = `0 0 ${wAttr} ${hAttr}`;
    }
    const vbParts = viewBox.trim().split(/[\s,]+/).map(Number);
    const vbW = vbParts[2] && vbParts[2] > 0 ? vbParts[2] : wAttr;
    const vbH = vbParts[3] && vbParts[3] > 0 ? vbParts[3] : hAttr;

    // 限制初始导入尺寸在合理范围（最大边 320px）
    const scale = Math.min(320 / vbW, 320 / vbH, 1.5);
    const initW = Math.max(60, Math.round(vbW * scale));
    const initH = Math.max(60, Math.round(vbH * scale));

    const id = `import-${Date.now()}`;
    const newActor: SceneActor = {
      id,
      name: labelName.replace(/\.svg$/i, ''),
      assetKey: 'imported-svg',
      x: Math.round((canvasWidth - initW) / 2),
      y: Math.round((canvasHeight - initH) / 2),
      width: initW,
      height: initH,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      viewBox,
      svgInner: svgEl.innerHTML,
    };

    setActors((prev) => {
      const next = [...prev, newActor];
      pushHistory(next);
      return next;
    });
    setSelectedIds([id]);
    toast.success(`已将「${newActor.name}」作为独立图层元素导入场景`);
  };

  // 若从社区「二次创作」带入 SVG URL，自动导入为独立场景图层
  const forkLoadedRef = useRef(false);
  useEffect(() => {
    if (!forkFileUrl || forkLoadedRef.current) return;
    forkLoadedRef.current = true;
    fetch(assetUrl(forkFileUrl))
      .then((res) => res.text())
      .then((svgText) => {
        addExternalSvgAsActor(svgText, forkPostTitle || '二次创作素材');
        if (forkPostTitle) {
          setSceneTitle(`${forkPostTitle} · 场景二创`);
        }
      })
      .catch(() => {
        toast.error('载入二次创作源 SVG 失败');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forkFileUrl, forkPostTitle]);

  const handleLoadMyFiles = useCallback(async () => {
    if (!token) return;
    setLoadingFiles(true);
    try {
      const list = await getMyFiles();
      setMyFiles(list.filter((f) => f.svgUrl));
    } catch {
      // 忽略
    } finally {
      setLoadingFiles(false);
    }
  }, [token]);

  useEffect(() => {
    if (leftTab === 'import' && token) {
      handleLoadMyFiles();
    }
  }, [leftTab, token, handleLoadMyFiles]);

  const handleImportFromMyFile = async (f: FileItem) => {
    if (!f.svgUrl) return;
    try {
      const res = await fetch(assetUrl(f.svgUrl));
      const text = await res.text();
      addExternalSvgAsActor(text, f.name);
    } catch {
      toast.error('读取 SVG 文件失败');
    }
  };

  const handleLocalSvgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await file.text();
      addExternalSvgAsActor(text, file.name);
    } catch {
      toast.error('读取本地 SVG 文件失败');
    }
  };

  // ==================== 画布指针交互（拖拽移动 / 四角缩放 / 旋转） ====================
  const clientToSceneCoords = useCallback((clientX: number, clientY: number) => {
    const svg = svgStageRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = svg.viewBox.baseVal.width / rect.width;
    const scaleY = svg.viewBox.baseVal.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }, []);

  const handleActorPointerDown = (
    e: React.PointerEvent,
    actor: SceneActor,
    mode: 'move' | 'resize-nw' | 'resize-ne' | 'resize-se' | 'resize-sw' | 'rotate' = 'move'
  ) => {
    e.stopPropagation();
    if (actor.locked) return;

    // 处理选中逻辑（支持 Shift 多选）
    let nextSelected = selectedIds;
    if (e.shiftKey) {
      if (selectedIds.includes(actor.id)) {
        nextSelected = selectedIds.filter((id) => id !== actor.id);
      } else {
        nextSelected = [...selectedIds, actor.id];
      }
      setSelectedIds(nextSelected);
    } else if (!selectedIds.includes(actor.id)) {
      nextSelected = [actor.id];
      setSelectedIds(nextSelected);
    }

    const initialSelectedMap = new Map<string, { x: number; y: number }>();
    for (const a of actors) {
      if (nextSelected.includes(a.id)) {
        initialSelectedMap.set(a.id, { x: a.x, y: a.y });
      }
    }

    dragStateRef.current = {
      mode,
      actorId: actor.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialActor: { ...actor },
      initialSelectedActors: initialSelectedMap,
      modified: false,
    };

    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    const svg = svgStageRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const factorX = canvasWidth / rect.width;
    const factorY = canvasHeight / rect.height;

    const dx = (e.clientX - drag.startClientX) * factorX;
    const dy = (e.clientY - drag.startClientY) * factorY;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    drag.modified = true;

    const init = drag.initialActor;
    const gridStep = snapToGrid ? 20 : 1;
    const snap = (v: number) => Math.round(v / gridStep) * gridStep;

    if (drag.mode === 'move') {
      setActors((prev) =>
        prev.map((a) => {
          const startPos = drag.initialSelectedActors.get(a.id);
          if (!startPos || a.locked) return a;
          return {
            ...a,
            x: snap(startPos.x + dx),
            y: snap(startPos.y + dy),
          };
        })
      );
    } else if (drag.mode === 'rotate') {
      const center = {
        x: init.x + init.width / 2,
        y: init.y + init.height / 2,
      };
      const curPt = clientToSceneCoords(e.clientX, e.clientY);
      const angleRad = Math.atan2(curPt.y - center.y, curPt.x - center.x);
      let angleDeg = Math.round((angleRad * 180) / Math.PI + 90);
      if (e.shiftKey) {
        angleDeg = Math.round(angleDeg / 15) * 15;
      }
      setActors((prev) =>
        prev.map((a) => (a.id === drag.actorId ? { ...a, rotation: angleDeg } : a))
      );
    } else {
      // 四角拉伸缩放
      let newX = init.x;
      let newY = init.y;
      let newW = init.width;
      let newH = init.height;

      if (drag.mode === 'resize-se') {
        newW = Math.max(30, snap(init.width + dx));
        newH = Math.max(30, snap(init.height + dy));
      } else if (drag.mode === 'resize-sw') {
        const w = Math.max(30, snap(init.width - dx));
        newX = init.x + (init.width - w);
        newW = w;
        newH = Math.max(30, snap(init.height + dy));
      } else if (drag.mode === 'resize-ne') {
        const h = Math.max(30, snap(init.height - dy));
        newY = init.y + (init.height - h);
        newW = Math.max(30, snap(init.width + dx));
        newH = h;
      } else if (drag.mode === 'resize-nw') {
        const w = Math.max(30, snap(init.width - dx));
        const h = Math.max(30, snap(init.height - dy));
        newX = init.x + (init.width - w);
        newY = init.y + (init.height - h);
        newW = w;
        newH = h;
      }

      setActors((prev) =>
        prev.map((a) =>
          a.id === drag.actorId
            ? { ...a, x: newX, y: newY, width: newW, height: newH }
            : a
        )
      );
    }
  };

  const handleStagePointerUp = () => {
    const drag = dragStateRef.current;
    if (!drag) return;
    dragStateRef.current = null;
    if (drag.modified) {
      pushHistory(actors);
    }
  };

  // ==================== 属性修改与图层操作 ====================
  const updateSelectedActor = (patch: Partial<SceneActor>, recordHistory = true) => {
    if (!selectedActor) return;
    const next = actors.map((a) => (a.id === selectedActor.id ? { ...a, ...patch } : a));
    setActors(next);
    if (recordHistory) {
      pushHistory(next);
    }
  };

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const now = Date.now();
    const clones: SceneActor[] = [];
    for (const a of actors) {
      if (selectedIds.includes(a.id)) {
        clones.push({
          ...a,
          id: `clone-${now}-${Math.random().toString(36).slice(2, 6)}`,
          name: `${a.name} 副本`,
          x: a.x + 30,
          y: a.y + 30,
        });
      }
    }
    const next = [...actors, ...clones];
    setActors(next);
    setSelectedIds(clones.map((c) => c.id));
    pushHistory(next);
  }, [actors, selectedIds, pushHistory]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const next = actors.filter((a) => !selectedIds.includes(a.id) || a.locked);
    setActors(next);
    setSelectedIds([]);
    pushHistory(next);
  }, [actors, selectedIds, pushHistory]);

  const moveLayerOrder = (actorId: string, dir: 'up' | 'down' | 'top' | 'bottom') => {
    const idx = actors.findIndex((a) => a.id === actorId);
    if (idx === -1) return;
    const next = [...actors];
    const [item] = next.splice(idx, 1);
    if (dir === 'up') {
      next.splice(Math.min(actors.length - 1, idx + 1), 0, item);
    } else if (dir === 'down') {
      next.splice(Math.max(0, idx - 1), 0, item);
    } else if (dir === 'top') {
      next.push(item);
    } else if (dir === 'bottom') {
      next.unshift(item);
    }
    setActors(next);
    pushHistory(next);
  };

  // ==================== 对齐与等距分布工具 ====================
  const handleAlign = (
    type: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom' | 'dist-h' | 'dist-v'
  ) => {
    if (selectedIds.length === 0) {
      toast.info('请先在画布中选择至少一个元素（按住 Shift 点击可多选）');
      return;
    }

    const targetActors = actors.filter((a) => selectedIds.includes(a.id) && !a.locked);
    if (targetActors.length === 0) return;

    // 单个元素：相对于画布对齐；多个元素：相对于选区边界框对齐
    const isSingle = targetActors.length === 1;
    const minX = isSingle ? 0 : Math.min(...targetActors.map((a) => a.x));
    const maxX = isSingle ? canvasWidth : Math.max(...targetActors.map((a) => a.x + a.width));
    const minY = isSingle ? 0 : Math.min(...targetActors.map((a) => a.y));
    const maxY = isSingle ? canvasHeight : Math.max(...targetActors.map((a) => a.y + a.height));

    let next = [...actors];

    if (type === 'dist-h') {
      if (targetActors.length < 3) {
        toast.info('水平等距分布需要选中至少 3 个元素');
        return;
      }
      const sorted = [...targetActors].sort((a, b) => a.x - b.x);
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const span = last.x - first.x;
      const step = span / (sorted.length - 1);
      const posMap = new Map<string, number>();
      sorted.forEach((a, i) => posMap.set(a.id, Math.round(first.x + i * step)));
      next = actors.map((a) => (posMap.has(a.id) ? { ...a, x: posMap.get(a.id)! } : a));
    } else if (type === 'dist-v') {
      if (targetActors.length < 3) {
        toast.info('垂直等距分布需要选中至少 3 个元素');
        return;
      }
      const sorted = [...targetActors].sort((a, b) => a.y - b.y);
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const span = last.y - first.y;
      const step = span / (sorted.length - 1);
      const posMap = new Map<string, number>();
      sorted.forEach((a, i) => posMap.set(a.id, Math.round(first.y + i * step)));
      next = actors.map((a) => (posMap.has(a.id) ? { ...a, y: posMap.get(a.id)! } : a));
    } else {
      next = actors.map((a) => {
        if (!selectedIds.includes(a.id) || a.locked) return a;
        if (type === 'left') return { ...a, x: minX };
        if (type === 'center-h') return { ...a, x: Math.round((minX + maxX - a.width) / 2) };
        if (type === 'right') return { ...a, x: maxX - a.width };
        if (type === 'top') return { ...a, y: minY };
        if (type === 'center-v') return { ...a, y: Math.round((minY + maxY - a.height) / 2) };
        if (type === 'bottom') return { ...a, y: maxY - a.height };
        return a;
      });
    }

    setActors(next);
    pushHistory(next);
  };

  // ==================== 智能构图自动排版 ====================
  const handleAutoLayout = (layoutMode: 'horizon' | 'golden' | 'circle') => {
    if (actors.length === 0) return;
    const next = actors.map((a, idx) => {
      if (a.locked) return a;
      // 全宽地形层固定底部
      if (a.width >= canvasWidth * 0.85) {
        return { ...a, x: 0, y: canvasHeight - a.height };
      }
      if (layoutMode === 'horizon') {
        const colCount = Math.max(1, actors.length);
        const spacing = canvasWidth / (colCount + 1);
        return {
          ...a,
          x: Math.round(spacing * (idx + 1) - a.width / 2),
          y: Math.round(canvasHeight * 0.55 - a.height / 2),
        };
      }
      if (layoutMode === 'golden') {
        const gx = idx % 2 === 0 ? canvasWidth * 0.382 : canvasWidth * 0.618;
        const gy = idx % 3 === 0 ? canvasHeight * 0.382 : canvasHeight * 0.618;
        return {
          ...a,
          x: Math.round(gx - a.width / 2 + (idx - actors.length / 2) * 35),
          y: Math.round(gy - a.height / 2),
        };
      }
      // 环绕构图
      const angle = (idx / Math.max(1, actors.length)) * Math.PI * 2;
      const rx = canvasWidth * 0.28;
      const ry = canvasHeight * 0.25;
      return {
        ...a,
        x: Math.round(canvasWidth / 2 + Math.cos(angle) * rx - a.width / 2),
        y: Math.round(canvasHeight / 2 + Math.sin(angle) * ry - a.height / 2),
      };
    });
    setActors(next);
    pushHistory(next);
    toast.success('已应用智能场景构图排版');
  };

  // ==================== 快捷键支持 ====================
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key === 'Escape') {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDuplicateSelected, handleDeleteSelected, selectedIds]);

  // ==================== 合成 SVG 与导出 / 保存 / 发布 ====================
  const composedSvgString = useMemo(
    () =>
      composeSceneToSvgString({
        width: canvasWidth,
        height: canvasHeight,
        bg,
        actors,
      }),
    [canvasWidth, canvasHeight, bg, actors]
  );

  const handleDownloadSvg = () => {
    const blob = new Blob([composedSvgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sceneTitle || 'scene-2d'}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('已下载合成后的 2D 场景 SVG');
  };

  const handleDownloadPng = async () => {
    setExportingPng(true);
    try {
      const svgBlob = new Blob([composedSvgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('SVG 渲染位图失败'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth * 2;
      canvas.height = canvasHeight * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('无法创建 Canvas 上下文');
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${sceneTitle || 'scene-2d'}-2x.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        toast.success('已导出 2x 超清场景 PNG');
      }, 'image/png');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '导出 PNG 失败');
    } finally {
      setExportingPng(false);
    }
  };

  const handleSaveToMyFiles = async () => {
    if (!token) {
      toast.info('请先登录后再保存到我的文件');
      router.push('/login?redirect=/tools/scene-composer');
      return;
    }
    setSaving(true);
    try {
      const name = `${sceneTitle || 'scene'}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`;
      const saved = await saveSvg(name, composedSvgString);
      try {
        localStorage.removeItem(SCENE_DRAFT_KEY);
      } catch {}
      toast.success(`已保存场景至我的文件：${saved.name}`);
      setTimeout(() => router.push('/my/files'), 1000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishScene = async () => {
    if (!token) {
      toast.info('请先登录后再发布作品');
      router.push('/login?redirect=/tools/scene-composer');
      return;
    }
    setPublishing(true);
    try {
      const name = `${sceneTitle || '2D场景'}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`;
      const saved = await saveSvg(name, composedSvgString);
      try {
        localStorage.removeItem(SCENE_DRAFT_KEY);
      } catch {}
      toast.success('已生成合成矢量图，正在跳转社区发布页...');
      setTimeout(() => {
        const forkQuery = forkPostId
          ? `&forkPostId=${encodeURIComponent(forkPostId)}${forkPostTitle ? `&forkTitle=${encodeURIComponent(forkPostTitle)}` : ''}`
          : '';
        router.push(
          `/community/publish?fileId=${saved.id}&title=${encodeURIComponent(sceneTitle || saved.name)}${forkQuery}`
        );
      }, 500);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存场景失败');
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0d0e11] text-white select-none">
      <Header />

      {/* 二次创作来源提示横幅 */}
      {forkPostId && (
        <div className="bg-emerald-500/10 border-b border-emerald-500/30 px-4 py-2 flex items-center justify-between text-xs">
          <span className="text-emerald-300 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            正在基于社区作品《{forkPostTitle || `#${forkPostId}`}》进行 2D 场景二次创作，点击右上角「发布社区」将自动关联原作并通知原作者。
          </span>
        </div>
      )}

      {/* 草稿恢复提示横幅 */}
      {draftBanner && (
        <div className="bg-[#f9cf00]/10 border-b border-[#f9cf00]/30 px-4 py-2 flex items-center justify-between text-xs">
          <span className="text-[#f9cf00] flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            检测到您上次有未导出的 2D 场景合成草稿（含 {draftBanner.actors.length} 个图层元素），是否恢复？
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setCanvasWidth(draftBanner.canvasWidth);
                setCanvasHeight(draftBanner.canvasHeight);
                setBg(draftBanner.bg);
                setActors(draftBanner.actors);
                pushHistory(draftBanner.actors, draftBanner.bg, draftBanner.canvasWidth, draftBanner.canvasHeight);
                setDraftBanner(null);
                toast.success('已恢复上次的场景草稿');
              }}
              className="px-3 py-1 rounded bg-[#f9cf00] text-black font-semibold hover:bg-[#e6bf00]"
            >
              恢复草稿
            </button>
            <button
              onClick={() => {
                try {
                  localStorage.removeItem(SCENE_DRAFT_KEY);
                } catch {}
                setDraftBanner(null);
              }}
              className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-white/70"
            >
              忽略
            </button>
          </div>
        </div>
      )}

      {/* ==================== 顶部主工具栏 ==================== */}
      <div className="h-14 border-b border-white/10 bg-[#131418]/90 backdrop-blur px-4 flex items-center justify-between gap-3 flex-wrap">
        {/* 左：场景标题与撤销重做 */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f9cf00]/10 border border-[#f9cf00]/30">
            <LayoutTemplate className="w-4 h-4 text-[#f9cf00]" />
            <span className="text-xs font-bold text-[#f9cf00]">2D 场景合成</span>
          </div>

          <input
            type="text"
            value={sceneTitle}
            onChange={(e) => setSceneTitle(e.target.value)}
            placeholder="输入场景名称..."
            className="w-40 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-[#f9cf00]/60"
          />

          <div className="h-4 w-px bg-white/10 mx-1" />

          <button
            onClick={handleUndo}
            disabled={!canUndo}
            className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-30 transition-colors"
            title="撤销 (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={!canRedo}
            className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-30 transition-colors"
            title="重做 (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* 中：对齐与等距分布工具组 + 智能构图 */}
        <div className="hidden xl:flex items-center gap-1 bg-white/[0.03] border border-white/10 rounded-xl p-1">
          <button
            onClick={() => handleAlign('left')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="左对齐"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleAlign('center-h')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="水平居中对齐"
          >
            <AlignCenterHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleAlign('right')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="右对齐"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <div className="h-3.5 w-px bg-white/10 mx-0.5" />
          <button
            onClick={() => handleAlign('top')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="顶对齐"
          >
            <AlignStartVertical className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleAlign('center-v')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="垂直居中对齐"
          >
            <AlignCenterVertical className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleAlign('bottom')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="底对齐"
          >
            <AlignEndVertical className="w-3.5 h-3.5" />
          </button>
          <div className="h-3.5 w-px bg-white/10 mx-0.5" />
          <button
            onClick={() => handleAlign('dist-h')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="水平等距分布（需多选 3 个以上元素）"
          >
            <Columns className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleAlign('dist-v')}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            title="垂直等距分布（需多选 3 个以上元素）"
          >
            <Rows className="w-3.5 h-3.5" />
          </button>
          <div className="h-3.5 w-px bg-white/10 mx-0.5" />
          <button
            onClick={() => setShowGrid((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[11px] flex items-center gap-1 transition-colors ${
              showGrid ? 'bg-[#f9cf00]/15 text-[#f9cf00]' : 'text-white/60 hover:bg-white/10'
            }`}
            title="切换参考网格显示"
          >
            <Grid className="w-3.5 h-3.5" />
            网格
          </button>
          <button
            onClick={() => setSnapToGrid((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[11px] transition-colors ${
              snapToGrid ? 'bg-[#f9cf00]/15 text-[#f9cf00]' : 'text-white/60 hover:bg-white/10'
            }`}
            title="拖拽时自动吸附 20px 网格"
          >
            吸附
          </button>
        </div>

        {/* 右：源码查看、下载、保存、一键发布社区 */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCodeModal(true)}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs text-white/80 flex items-center gap-1.5 transition-colors"
            title="查看合成后的 SVG 源码"
          >
            <Code2 className="w-3.5 h-3.5 text-[#f9cf00]" />
            <span className="hidden sm:inline">SVG 源码</span>
          </button>

          <button
            onClick={handleDownloadSvg}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs text-white/90 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出 SVG</span>
          </button>

          <button
            onClick={handleDownloadPng}
            disabled={exportingPng}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs text-white/90 flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {exportingPng ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileImage className="w-3.5 h-3.5 text-blue-400" />}
            <span>导出 PNG</span>
          </button>

          <button
            onClick={handleSaveToMyFiles}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#f9cf00]" />}
            <span>保存文件</span>
          </button>

          <button
            onClick={handlePublishScene}
            disabled={publishing}
            className="px-3.5 py-1.5 rounded-lg bg-[#f9cf00] hover:bg-[#e6bf00] text-black text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-md shadow-[#f9cf00]/10"
          >
            {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>发布社区</span>
          </button>
        </div>
      </div>

      {/* ==================== 主工作区（左素材与文本合成 + 中画布舞台 + 右图层属性） ==================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* ==================== 左侧栏：文本合成 / 矢量素材库 / 导入 / 背景设置 ==================== */}
        <aside className="w-80 border-r border-white/10 bg-[#131418] flex flex-col shrink-0">
          {/* 4 Tab 切换 */}
          <div className="grid grid-cols-4 border-b border-white/10 p-1.5 gap-1 bg-black/20">
            {[
              { key: 'prompt' as const, label: '文本合成', icon: Wand2 },
              { key: 'assets' as const, label: '素材库', icon: Sparkles },
              { key: 'import' as const, label: '导入SVG', icon: FolderOpen },
              { key: 'bg' as const, label: '背景画幅', icon: Palette },
            ].map((t) => {
              const Icon = t.icon;
              const active = leftTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setLeftTab(t.key)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-medium transition-all ${
                    active
                      ? 'bg-[#f9cf00] text-black font-semibold shadow'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Tab 1: 文本场景合成 */}
            {leftTab === 'prompt' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-white/90 mb-1.5 flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5 text-[#f9cf00]" />
                    自然语言描述合成 2D 场景
                  </label>
                  <p className="text-[11px] text-white/45 mb-2.5 leading-relaxed">
                    输入包含时间氛围（夕阳/星夜/春日/深空）、地形（山脉/海浪/草坡/城市）与主体（热气球/灯塔/风车/帆船/火箭/松林/飞鸟）的描述，一键自动排布远中近景图层：
                  </p>
                  <textarea
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    rows={3}
                    placeholder="例如：夕阳落日下的连绵山峦、苍翠草坡、热气球与飞鸟群..."
                    className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00] resize-none leading-relaxed"
                  />
                  <button
                    onClick={handleGenerateFromPrompt}
                    className="mt-2.5 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#f9cf00] to-[#ff9500] text-black font-bold text-xs hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 shadow-lg shadow-[#f9cf00]/10"
                  >
                    <Wand2 className="w-4 h-4" />
                    一键合成 2D 场景
                  </button>
                </div>

                {/* 精选场景模板 */}
                <div className="pt-4 border-t border-white/10">
                  <h4 className="text-xs font-semibold text-white/80 mb-2.5">
                    精选多图层场景预设（点击一键载入）
                  </h4>
                  <div className="space-y-2.5">
                    {SCENE_PRESET_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.key}
                        onClick={() => handleApplyPresetTemplate(tpl.key)}
                        className="w-full p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#f9cf00]/50 hover:bg-[#f9cf00]/5 text-left transition-all group"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold text-white group-hover:text-[#f9cf00] transition-colors">
                            {tpl.name}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/60">
                            {tpl.actors.length} 图层
                          </span>
                        </div>
                        <p className="text-[11px] text-white/45 line-clamp-2 leading-relaxed">
                          {tpl.prompt}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 智能重排构图 */}
                <div className="pt-4 border-t border-white/10">
                  <h4 className="text-xs font-semibold text-white/80 mb-2">
                    智能空间构图重排
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleAutoLayout('horizon')}
                      className="px-2 py-2 rounded-lg bg-white/5 border border-white/10 hover:border-[#f9cf00]/40 text-[11px] text-white/80 hover:text-white transition-colors"
                    >
                      地平线陈列
                    </button>
                    <button
                      onClick={() => handleAutoLayout('golden')}
                      className="px-2 py-2 rounded-lg bg-white/5 border border-white/10 hover:border-[#f9cf00]/40 text-[11px] text-white/80 hover:text-white transition-colors"
                    >
                      黄金分割点
                    </button>
                    <button
                      onClick={() => handleAutoLayout('circle')}
                      className="px-2 py-2 rounded-lg bg-white/5 border border-white/10 hover:border-[#f9cf00]/40 text-[11px] text-white/80 hover:text-white transition-colors"
                    >
                      环绕中心
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Tab 2: 内置矢量素材库 */}
            {leftTab === 'assets' && (
              <>
                <div className="flex items-center gap-1 flex-wrap">
                  {ASSET_CATEGORIES.map((cat) => (
                    <button
                      key={cat.key}
                      onClick={() => setAssetCategory(cat.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs transition-colors ${
                        assetCategory === cat.key
                          ? 'bg-[#f9cf00]/20 text-[#f9cf00] border border-[#f9cf00]/40 font-medium'
                          : 'bg-white/5 text-white/60 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {SCENE_ASSETS.filter((a) => a.category === assetCategory).map((asset) => (
                    <button
                      key={asset.key}
                      onClick={() => handleAddAsset(asset)}
                      className="group p-2.5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#f9cf00]/50 hover:bg-white/[0.06] transition-all flex flex-col items-center"
                    >
                      <div className="w-full h-20 rounded-lg bg-black/40 flex items-center justify-center p-2 overflow-hidden mb-2">
                        <svg
                          viewBox={asset.viewBox}
                          className="w-full h-full object-contain"
                          dangerouslySetInnerHTML={{
                            __html: asset.svgInner.replace(/\{\{TEXT\}\}/g, '标题'),
                          }}
                        />
                      </div>
                      <span className="text-xs text-white/80 group-hover:text-[#f9cf00] font-medium truncate w-full text-center">
                        + {asset.name}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Tab 3: 导入外部或我的文件 SVG */}
            {leftTab === 'import' && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-semibold text-white/85 mb-2">
                    从本地上传 SVG 素材加入场景
                  </h4>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".svg,image/svg+xml"
                    onChange={handleLocalSvgUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 rounded-xl bg-white/5 border border-dashed border-white/20 hover:border-[#f9cf00]/60 hover:bg-[#f9cf00]/5 text-xs text-white/80 flex items-center justify-center gap-2 transition-all"
                  >
                    <Upload className="w-4 h-4 text-[#f9cf00]" />
                    选择本地 .svg 文件导入
                  </button>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <h4 className="text-xs font-semibold text-white/85 mb-2">
                    从「我的文件」导入矢量图
                  </h4>
                  {!token ? (
                    <p className="text-xs text-white/40 py-6 text-center">
                      请先登录后加载您的云端 SVG 文件
                    </p>
                  ) : loadingFiles ? (
                    <div className="py-8 text-center text-white/40 text-xs">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" />
                      加载文件中...
                    </div>
                  ) : myFiles.length === 0 ? (
                    <p className="text-xs text-white/40 py-6 text-center">
                      暂无已保存的 SVG 文件，可先通过「图片转 SVG」或「SVG 画板」创建
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {myFiles.map((f) => (
                        <button
                          key={f.id}
                          onClick={() => handleImportFromMyFile(f)}
                          className="p-2 rounded-xl bg-white/[0.03] border border-white/10 hover:border-[#f9cf00]/50 text-left transition-all group"
                        >
                          <div className="w-full h-16 rounded bg-black/40 overflow-hidden mb-1.5 flex items-center justify-center">
                            {f.thumbnailUrl || f.svgUrl ? (
                              <img
                                src={assetUrl(f.thumbnailUrl || f.svgUrl!)}
                                alt={f.name}
                                className="max-w-full max-h-full object-contain"
                              />
                            ) : null}
                          </div>
                          <p className="text-[11px] text-white/80 group-hover:text-[#f9cf00] truncate">
                            {f.name}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 4: 画幅尺寸与背景预设 */}
            {leftTab === 'bg' && (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-semibold text-white/85 mb-2">场景画幅比例</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {SCENE_CANVAS_PRESETS.map((cp) => {
                      const active = canvasWidth === cp.width && canvasHeight === cp.height;
                      return (
                        <button
                          key={cp.key}
                          onClick={() => {
                            setCanvasWidth(cp.width);
                            setCanvasHeight(cp.height);
                            pushHistory(actors, bg, cp.width, cp.height);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                              : 'bg-white/[0.03] border-white/10 text-white/75 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="text-xs font-semibold">{cp.name}</div>
                          <div className="text-[10px] opacity-60 mt-0.5">{cp.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <h4 className="text-xs font-semibold text-white/85 mb-2">天空与氛围背景预设</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {SCENE_BG_PRESETS.map((preset) => {
                      const active = bg.key === preset.key;
                      return (
                        <button
                          key={preset.key}
                          onClick={() => {
                            setBg(preset);
                            pushHistory(actors, preset, canvasWidth, canvasHeight);
                          }}
                          className={`p-2 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                            active
                              ? 'border-[#f9cf00] bg-[#f9cf00]/10'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          <div
                            className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                            style={{
                              background:
                                preset.type === 'gradient'
                                  ? `linear-gradient(to bottom, ${preset.topColor}, ${preset.bottomColor})`
                                  : preset.type === 'solid'
                                  ? preset.topColor
                                  : 'repeating-conic-gradient(#333 0% 25%, #111 0% 50%) 50% / 10px 10px',
                            }}
                          />
                          <span className="text-xs font-medium truncate">{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {bg.type !== 'none' && (
                  <div className="pt-4 border-t border-white/10 space-y-3">
                    <h4 className="text-xs font-semibold text-white/85">自定义背景配色</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-white/50 mb-1">顶部色</label>
                        <input
                          type="color"
                          value={bg.topColor}
                          onChange={(e) => {
                            const nextBg = { ...bg, key: 'custom', topColor: e.target.value };
                            setBg(nextBg);
                          }}
                          className="w-full h-9 rounded-lg cursor-pointer bg-transparent border border-white/10"
                        />
                      </div>
                      {bg.type === 'gradient' && (
                        <div>
                          <label className="block text-[11px] text-white/50 mb-1">底部色</label>
                          <input
                            type="color"
                            value={bg.bottomColor}
                            onChange={(e) => {
                              const nextBg = {
                                ...bg,
                                key: 'custom',
                                bottomColor: e.target.value,
                                accentColor: undefined,
                              };
                              setBg(nextBg);
                            }}
                            className="w-full h-9 rounded-lg cursor-pointer bg-transparent border border-white/10"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* ==================== 中央：2D 场景合成交互舞台 ==================== */}
        <main
          className="flex-1 relative bg-[#090a0d] overflow-auto flex items-center justify-center p-8"
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerDown={() => setSelectedIds([])}
        >
          {/* 舞台缩放控制悬浮条 */}
          <div
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#15161a]/95 border border-white/10 shadow-xl backdrop-blur"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(2)))}
              className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white"
              title="缩小视图"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono text-white/80 min-w-[48px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}
              className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white"
              title="放大视图"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(0.75)}
              className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white"
              title="重置缩放"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 场景 SVG 容器 */}
          <div
            className="relative shadow-2xl rounded-lg overflow-hidden ring-1 ring-white/15 transition-all"
            style={{
              width: Math.round(canvasWidth * zoom),
              height: Math.round(canvasHeight * zoom),
              backgroundImage:
                bg.type === 'none'
                  ? 'repeating-conic-gradient(#1f2128 0% 25%, #14151a 0% 50%)'
                  : undefined,
              backgroundSize: '24px 24px',
            }}
          >
            <svg
              ref={svgStageRef}
              viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
              className="w-full h-full block"
            >
              {/* 背景定义 */}
              <defs>
                {bg.type === 'gradient' && (
                  <linearGradient id="stage-bg-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={bg.topColor} />
                    {bg.accentColor ? (
                      <>
                        <stop offset="60%" stopColor={bg.bottomColor} />
                        <stop offset="100%" stopColor={bg.accentColor} />
                      </>
                    ) : (
                      <stop offset="100%" stopColor={bg.bottomColor} />
                    )}
                  </linearGradient>
                )}
                {showGrid && (
                  <pattern id="stage-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path
                      d="M 40 0 L 0 0 0 40"
                      fill="none"
                      stroke="rgba(255,255,255,0.07)"
                      strokeWidth="1"
                    />
                  </pattern>
                )}
              </defs>

              {/* 背景填充层 */}
              {bg.type === 'gradient' && (
                <rect width={canvasWidth} height={canvasHeight} fill="url(#stage-bg-grad)" />
              )}
              {bg.type === 'solid' && (
                <rect width={canvasWidth} height={canvasHeight} fill={bg.topColor} />
              )}

              {/* 网格辅助线层 */}
              {showGrid && (
                <rect
                  width={canvasWidth}
                  height={canvasHeight}
                  fill="url(#stage-grid)"
                  pointerEvents="none"
                />
              )}

              {/* 渲染所有可见场景演员 */}
              {actors.map((actor) => {
                if (!actor.visible) return null;
                const cx = actor.x + actor.width / 2;
                const cy = actor.y + actor.height / 2;
                const transforms: string[] = [];
                if (actor.rotation !== 0) {
                  transforms.push(`rotate(${actor.rotation} ${cx} ${cy})`);
                }
                if (actor.scaleX !== 1 || actor.scaleY !== 1) {
                  transforms.push(
                    `translate(${cx} ${cy}) scale(${actor.scaleX} ${actor.scaleY}) translate(${-cx} ${-cy})`
                  );
                }
                const isSelected = selectedIds.includes(actor.id);

                return (
                  <g
                    key={actor.id}
                    transform={transforms.join(' ') || undefined}
                    opacity={actor.opacity}
                    onPointerDown={(e) => handleActorPointerDown(e, actor, 'move')}
                    className={actor.locked ? 'cursor-not-allowed' : 'cursor-move'}
                  >
                    {/* 透明命中热区，方便点选镂空图形 */}
                    <rect
                      x={actor.x}
                      y={actor.y}
                      width={actor.width}
                      height={actor.height}
                      fill="transparent"
                    />
                    <svg
                      x={actor.x}
                      y={actor.y}
                      width={actor.width}
                      height={actor.height}
                      viewBox={actor.viewBox}
                      preserveAspectRatio="none"
                      dangerouslySetInnerHTML={{
                        __html: renderActorSvgInner(actor),
                      }}
                    />

                    {/* 选中框与交互手柄 */}
                    {isSelected && !actor.locked && (
                      <g>
                        <rect
                          x={actor.x}
                          y={actor.y}
                          width={actor.width}
                          height={actor.height}
                          fill="none"
                          stroke="#f9cf00"
                          strokeWidth={2 / zoom}
                          strokeDasharray={`${6 / zoom} ${4 / zoom}`}
                          pointerEvents="none"
                        />

                        {/* 顶部旋转连接线与手柄 */}
                        <line
                          x1={cx}
                          y1={actor.y}
                          x2={cx}
                          y2={actor.y - 24 / zoom}
                          stroke="#f9cf00"
                          strokeWidth={1.5 / zoom}
                          pointerEvents="none"
                        />
                        <circle
                          cx={cx}
                          cy={actor.y - 24 / zoom}
                          r={6 / zoom}
                          fill="#f9cf00"
                          stroke="#000"
                          strokeWidth={1.5 / zoom}
                          className="cursor-grab"
                          onPointerDown={(e) => handleActorPointerDown(e, actor, 'rotate')}
                        />

                        {/* 4 个角缩放手柄 */}
                        {(
                          [
                            { mode: 'resize-nw', hx: actor.x, hy: actor.y, cursor: 'cursor-nwse-resize' },
                            { mode: 'resize-ne', hx: actor.x + actor.width, hy: actor.y, cursor: 'cursor-nesw-resize' },
                            { mode: 'resize-se', hx: actor.x + actor.width, hy: actor.y + actor.height, cursor: 'cursor-nwse-resize' },
                            { mode: 'resize-sw', hx: actor.x, hy: actor.y + actor.height, cursor: 'cursor-nesw-resize' },
                          ] as const
                        ).map((h) => (
                          <rect
                            key={h.mode}
                            x={h.hx - 5 / zoom}
                            y={h.hy - 5 / zoom}
                            width={10 / zoom}
                            height={10 / zoom}
                            fill="#ffffff"
                            stroke="#f9cf00"
                            strokeWidth={2 / zoom}
                            className={h.cursor}
                            onPointerDown={(e) => handleActorPointerDown(e, actor, h.mode)}
                          />
                        ))}
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </main>

        {/* ==================== 右侧栏：图层编排栈 + 选中演员属性面板 ==================== */}
        <aside className="w-80 border-l border-white/10 bg-[#131418] flex flex-col shrink-0">
          {/* 上半部分：选中演员属性检查器 */}
          <div className="p-4 border-b border-white/10">
            <h3 className="text-xs font-bold text-white/90 uppercase tracking-wider mb-3 flex items-center justify-between">
              <span>元素变换与属性</span>
              {selectedIds.length > 1 && (
                <span className="px-2 py-0.5 rounded-full bg-[#f9cf00]/20 text-[#f9cf00] text-[10px]">
                  已多选 {selectedIds.length} 项
                </span>
              )}
            </h3>

            {!selectedActor ? (
              <div className="py-6 text-center text-xs text-white/35 bg-white/[0.02] rounded-xl border border-white/5">
                点击画布或下方列表中的图层元素进行编辑
                <br />
                <span className="text-[11px] text-white/25">（按住 Shift 点击可多选对齐）</span>
              </div>
            ) : (
              <div className="space-y-3">
                {/* 名称与快捷复制删除 */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={selectedActor.name}
                    onChange={(e) => updateSelectedActor({ name: e.target.value }, false)}
                    onBlur={() => pushHistory(actors)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-[#f9cf00]"
                  />
                  <button
                    onClick={handleDuplicateSelected}
                    className="p-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white/70 hover:text-white"
                    title="复制元素 (Ctrl+D)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleDeleteSelected}
                    className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 text-rose-400"
                    title="删除元素 (Delete)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 坐标与尺寸数值输入 */}
                <div className="grid grid-cols-4 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-white/40 mb-0.5">X</label>
                    <input
                      type="number"
                      value={Math.round(selectedActor.x)}
                      onChange={(e) => updateSelectedActor({ x: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded bg-white/5 border border-white/10 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/40 mb-0.5">Y</label>
                    <input
                      type="number"
                      value={Math.round(selectedActor.y)}
                      onChange={(e) => updateSelectedActor({ y: Number(e.target.value) })}
                      className="w-full px-2 py-1 rounded bg-white/5 border border-white/10 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/40 mb-0.5">宽 W</label>
                    <input
                      type="number"
                      min={20}
                      value={Math.round(selectedActor.width)}
                      onChange={(e) =>
                        updateSelectedActor({ width: Math.max(20, Number(e.target.value)) })
                      }
                      className="w-full px-2 py-1 rounded bg-white/5 border border-white/10 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-white/40 mb-0.5">高 H</label>
                    <input
                      type="number"
                      min={20}
                      value={Math.round(selectedActor.height)}
                      onChange={(e) =>
                        updateSelectedActor({ height: Math.max(20, Number(e.target.value)) })
                      }
                      className="w-full px-2 py-1 rounded bg-white/5 border border-white/10 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* 旋转与透明度 */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex justify-between text-[11px] text-white/60 mb-1">
                      <span>旋转角度</span>
                      <span className="font-mono">{selectedActor.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={selectedActor.rotation}
                      onChange={(e) =>
                        updateSelectedActor({ rotation: Number(e.target.value) }, false)
                      }
                      onMouseUp={() => pushHistory(actors)}
                      className="w-full h-1.5 accent-[#f9cf00] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-white/60 mb-1">
                      <span>不透明度</span>
                      <span className="font-mono">{Math.round(selectedActor.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selectedActor.opacity}
                      onChange={(e) =>
                        updateSelectedActor({ opacity: Number(e.target.value) }, false)
                      }
                      onMouseUp={() => pushHistory(actors)}
                      className="w-full h-1.5 accent-[#f9cf00] cursor-pointer"
                    />
                  </div>
                </div>

                {/* 镜像翻转与重置旋转 */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      updateSelectedActor({ scaleX: selectedActor.scaleX * -1 })
                    }
                    className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs flex items-center justify-center gap-1"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    水平翻转
                  </button>
                  <button
                    onClick={() =>
                      updateSelectedActor({ scaleY: selectedActor.scaleY * -1 })
                    }
                    className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs flex items-center justify-center gap-1"
                  >
                    <FlipVertical className="w-3.5 h-3.5" />
                    垂直翻转
                  </button>
                  <button
                    onClick={() => updateSelectedActor({ rotation: 0, scaleX: 1, scaleY: 1 })}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-xs"
                    title="重置旋转与翻转"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 文字标牌内容编辑 */}
                {selectedActor.svgInner.includes('{{TEXT}}') && (
                  <div>
                    <label className="block text-[11px] text-white/60 mb-1">标牌文字内容</label>
                    <input
                      type="text"
                      value={selectedActor.customText || ''}
                      onChange={(e) =>
                        updateSelectedActor({ customText: e.target.value }, false)
                      }
                      onBlur={() => pushHistory(actors)}
                      placeholder="输入标牌展示文字..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-[#f9cf00]"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 下半部分：场景图层树（支持前后遮挡排序、显隐、锁定） */}
          <div className="flex-1 flex flex-col min-h-0 p-4">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-white/90 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#f9cf00]" />
                场景图层编排 ({actors.length})
              </h3>
              {actors.length > 0 && (
                <button
                  onClick={() => {
                    setActors([]);
                    setSelectedIds([]);
                    pushHistory([]);
                  }}
                  className="text-[11px] text-white/40 hover:text-rose-400 transition-colors"
                >
                  清空场景
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {/* 顶部显示最上层元素（逆序展示，符合设计师直觉） */}
              {[...actors].reverse().map((actor) => {
                const isSelected = selectedIds.includes(actor.id);
                return (
                  <div
                    key={actor.id}
                    onClick={(e) => {
                      if (e.shiftKey) {
                        setSelectedIds((prev) =>
                          prev.includes(actor.id)
                            ? prev.filter((id) => id !== actor.id)
                            : [...prev, actor.id]
                        );
                      } else {
                        setSelectedIds([actor.id]);
                      }
                    }}
                    className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-white'
                        : 'bg-white/[0.02] border-white/5 text-white/75 hover:bg-white/[0.05]'
                    }`}
                  >
                    {/* 缩略预览 */}
                    <div className="w-7 h-7 rounded bg-black/40 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      <svg
                        viewBox={actor.viewBox}
                        className="w-full h-full"
                        dangerouslySetInnerHTML={{
                          __html: renderActorSvgInner(actor),
                        }}
                      />
                    </div>

                    <span className="flex-1 truncate font-medium">{actor.name}</span>

                    {/* 层级上下移与显隐锁定按钮 */}
                    <div
                      className="flex items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => moveLayerOrder(actor.id, 'top')}
                        className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white"
                        title="置于顶层"
                      >
                        <ChevronsUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => moveLayerOrder(actor.id, 'up')}
                        className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white"
                        title="上移一层"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => moveLayerOrder(actor.id, 'down')}
                        className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white"
                        title="下移一层"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => moveLayerOrder(actor.id, 'bottom')}
                        className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white"
                        title="置于底层"
                      >
                        <ChevronsDown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => {
                          const next = actors.map((a) =>
                            a.id === actor.id ? { ...a, visible: !a.visible } : a
                          );
                          setActors(next);
                          pushHistory(next);
                        }}
                        className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white"
                        title={actor.visible ? '隐藏图层' : '显示图层'}
                      >
                        {actor.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-white/25" />
                        )}
                      </button>
                      <button
                        onClick={() => {
                          const next = actors.map((a) =>
                            a.id === actor.id ? { ...a, locked: !a.locked } : a
                          );
                          setActors(next);
                          pushHistory(next);
                        }}
                        className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white"
                        title={actor.locked ? '解锁图层' : '锁定图层'}
                      >
                        {actor.locked ? (
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 text-white/30" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* ==================== 合成 SVG 源码查看与复制弹窗 ==================== */}
      {showCodeModal && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowCodeModal(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-[#15161a] border border-white/10 p-6 shadow-2xl flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-5 h-5 text-[#f9cf00]" />
                <h3 className="text-base font-bold text-white">
                  2D 场景合成 SVG 源码（{actors.filter((a) => a.visible).length} 个可见图层）
                </h3>
              </div>
              <button
                onClick={() => setShowCodeModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/50 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="flex-1 overflow-auto p-4 rounded-xl bg-black/60 border border-white/10 text-xs font-mono text-emerald-300/90 leading-relaxed">
              {composedSvgString}
            </pre>

            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(composedSvgString);
                    toast.success('SVG 源码已复制到剪贴板');
                  } catch {
                    toast.error('复制失败');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#f9cf00] text-black text-xs font-semibold hover:bg-[#e6bf00] flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                复制 SVG 代码
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
