'use client';

/**
 * SVG 图层（元素）面板。
 *
 * 功能：
 * - 点击选中
 * - 眼睛图标切换显示/隐藏
 * - 一键全部隐藏 / 全部显示
 * - 点击 tag 徽章批量隐藏该类型
 * - 分页渲染（大文件不卡）
 */

import { useEffect, useMemo, useState } from 'react';
import {
  Square,
  Circle,
  Triangle,
  Type,
  PenTool,
  Minus,
  Hexagon,
  HelpCircle,
  Eye,
  EyeOff,
  Trash2,
} from 'lucide-react';

/** 单个图层元素的元信息 */
export type LayerItem = {
  id: string;
  tag: string;
  label: string;
  hint?: string;
};

interface Props {
  layers: LayerItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** 已隐藏的元素 id 集合 */
  hiddenIds: Set<string>;
  /** 切换单个元素显示/隐藏 */
  onToggleVisible: (id: string) => void;
  /** 批量设置一组元素的可见性 */
  onSetVisibleBatch: (ids: string[], visible: boolean) => void;
  /** 删除某个元素 */
  onDelete: (id: string) => void;
}

/** 首屏渲染数量 */
const INITIAL_VISIBLE = 100;
/** 每次"加载更多"增加的数量 */
const LOAD_MORE_STEP = 200;

/** 根据 SVG 标签名选择图标 */
function tagIcon(tag: string) {
  switch (tag.toLowerCase()) {
    case 'rect': return Square;
    case 'circle':
    case 'ellipse': return Circle;
    case 'polygon': return Hexagon;
    case 'polyline': return Triangle;
    case 'line': return Minus;
    case 'text': return Type;
    case 'path': return PenTool;
    default: return HelpCircle;
  }
}

export function LayerPanel({
  layers,
  selectedId,
  onSelect,
  hiddenIds,
  onToggleVisible,
  onSetVisibleBatch,
  onDelete,
}: Props) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE);
  }, [layers]);

  useEffect(() => {
    if (!selectedId) return;
    const m = selectedId.match(/^layer-(\d+)$/);
    if (!m) return;
    const idx = parseInt(m[1], 10);
    if (idx >= visibleCount) {
      setVisibleCount(idx + 50);
    }
  }, [selectedId, visibleCount]);

  /** 按 tag 聚合：{ tag: { count, ids: [...] } } */
  const stats = useMemo(() => {
    const m = new Map<string, { count: number; ids: string[] }>();
    for (const l of layers) {
      const cur = m.get(l.tag) ?? { count: 0, ids: [] };
      cur.count++;
      cur.ids.push(l.id);
      m.set(l.tag, cur);
    }
    return Array.from(m.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [layers]);

  const visibleLayers = useMemo(
    () => layers.slice(0, visibleCount),
    [layers, visibleCount]
  );
  const hasMore = layers.length > visibleCount;
  const remaining = layers.length - visibleCount;
  const hiddenCount = hiddenIds.size;
  const allHidden = layers.length > 0 && hiddenIds.size === layers.length;

  const hideAll = () => {
    onSetVisibleBatch(layers.map((l) => l.id), false);
  };
  const showAll = () => {
    onSetVisibleBatch(layers.map((l) => l.id), true);
  };

  return (
    <div className="glass-card overflow-hidden flex flex-col max-h-[calc(100vh-220px)]">
      {/* 头部 */}
      <div className="px-4 py-3 border-b border-white/10">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-white/80">图层</h3>
          <span className="text-xs text-white/40">
            {hiddenCount > 0 && `${hiddenCount} 隐藏 · `}
            {hasMore
              ? `${visibleCount} / ${layers.length}`
              : `${layers.length} 个元素`}
          </span>
        </div>

        {/* 一键隐藏/显示 */}
        {layers.length > 0 && (
          <div className="flex gap-1.5 mb-2">
            <button
              onClick={allHidden ? showAll : hideAll}
              className="flex-1 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-white/70 hover:bg-white/10 transition-colors flex items-center justify-center gap-1"
            >
              {allHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              {allHidden ? '全部显示' : '全部隐藏'}
            </button>
          </div>
        )}

        {/* 按类型徽章（点击批量切换） */}
        {stats.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {stats.map(([tag, info]) => {
              const Icon = tagIcon(tag);
              const allOfTypeHidden = info.ids.every((id) => hiddenIds.has(id));
              return (
                <button
                  key={tag}
                  onClick={() => onSetVisibleBatch(info.ids, allOfTypeHidden)}
                  title={allOfTypeHidden ? `显示所有 ${tag}` : `隐藏所有 ${tag}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                    allOfTypeHidden
                      ? 'bg-white/2 border-white/5 text-white/30'
                      : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white/80'
                  }`}
                >
                  <Icon className="w-2.5 h-2.5" />
                  {tag}
                  <span className="text-white/40">{info.count}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 列表 */}
      <div className="flex-1 overflow-y-auto">
        {layers.length === 0 ? (
          <div className="p-6 text-center text-xs text-white/40">
            未检测到可编辑元素
          </div>
        ) : (
          <>
            <ul className="py-1">
              {visibleLayers.map((l, i) => {
                const Icon = tagIcon(l.tag);
                const active = l.id === selectedId;
                const hidden = hiddenIds.has(l.id);
                return (
                  <li key={l.id} className="group">
                    <div
                      className={`flex items-center gap-1 pr-2 transition-colors ${
                        active
                          ? 'bg-[#f9cf00]/15 border-l-2 border-[#f9cf00]'
                          : 'border-l-2 border-transparent hover:bg-white/5'
                      }`}
                    >
                      <button
                        onClick={() => onSelect(l.id)}
                        className="flex-1 text-left px-2 py-2 flex items-center gap-2 min-w-0"
                      >
                        <span
                          className={`text-[10px] w-8 shrink-0 text-right ${
                            active ? 'text-[#f9cf00]' : 'text-white/30'
                          }`}
                        >
                          {i + 1}
                        </span>
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            hidden
                              ? 'text-white/20'
                              : active
                              ? 'text-[#f9cf00]'
                              : 'text-white/50'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-xs truncate ${
                              hidden
                                ? 'text-white/30 line-through'
                                : active
                                ? 'text-[#f9cf00]'
                                : 'text-white/80'
                            }`}
                          >
                            {l.label}
                          </p>
                          {l.hint && (
                            <p
                              className={`text-[10px] truncate ${
                                hidden ? 'text-white/20' : 'text-white/30'
                              }`}
                            >
                              {l.hint}
                            </p>
                          )}
                        </div>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVisible(l.id);
                        }}
                        className={`p-1.5 rounded transition-colors shrink-0 ${
                          hidden
                            ? 'text-white/30 hover:text-white/60'
                            : 'text-white/50 hover:text-white'
                        }`}
                        title={hidden ? '显示' : '隐藏'}
                      >
                        {hidden ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(l.id);
                        }}
                        className="p-1.5 rounded transition-colors shrink-0 text-red-400/50 hover:text-red-400 hover:bg-red-500/10"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {hasMore && (
              <div className="px-3 py-3 border-t border-white/10">
                <button
                  onClick={() => setVisibleCount((c) => c + LOAD_MORE_STEP)}
                  className="w-full py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-xs hover:bg-white/10 transition-colors"
                >
                  加载更多（还剩 {remaining} 个）
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
