'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { ThumbnailImage } from '@/components/thumbnail-image';
import { toast } from '@/lib/toast-store';
import { confirm } from '@/lib/confirm-store';
import { ImageViewer } from '@/components/image-viewer';
import { getMyFiles, deleteFile, batchDeleteFiles, renameFile } from '@/lib/api/files';
import { assetUrl } from '@/lib/api/client';
import { downloadFile } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import type { FileItem } from '@/types/api';
import {
  Download, FolderOpen, Trash2, Check, X, Settings,
  ZoomIn, ZoomOut, CheckSquare, Square, ChevronLeft, ChevronRight,
  ChevronDown, ImagePlus, FileImage, Sparkles, Pencil,
} from 'lucide-react';

const PAGE_SIZE_OPTIONS = [20, 50, 100];

/** 分类标签 */
const CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'SVG', label: 'SVG' },
  { key: 'PNG', label: 'PNG' },
  { key: 'JPG', label: 'JPG' },
  { key: 'OTHER', label: '其他' },
] as const;

type CategoryKey = typeof CATEGORIES[number]['key'];

function getFileCategory(f: FileItem): CategoryKey {
  // 转换成功的有 svgUrl 且 source 为 convert
  if (f.source === 'convert' && f.svgUrl) return 'SVG';
  const fmt = (f.format || '').toUpperCase();
  if (fmt === 'SVG') return 'SVG';
  if (fmt === 'PNG') return 'PNG';
  if (fmt === 'JPG' || fmt === 'JPEG') return 'JPG';
  return 'OTHER';
}

/** 判断下载按钮的文字 */
function getDownloadLabel(f: FileItem): string {
  if (f.source === 'convert' && f.svgUrl) return '下载 SVG';
  if (f.source === 'upscale' && f.svgUrl) return '下载图片';
  return '下载文件';
}

/** 判断下载的文件名 */
function getDownloadFilename(f: FileItem): string {
  if (f.source === 'convert' && f.svgUrl) {
    return f.name.replace(/\.[^.]+$/, '') + '.svg';
  }
  if (f.source === 'upscale' && f.svgUrl) {
    return f.name.replace(/\.[^.]+$/, '') + '_upscaled.png';
  }
  return f.name;
}

/** 判断下载 URL */
function getDownloadUrl(f: FileItem): string {
  return assetUrl(f.svgUrl || f.originalUrl);
}

/** "新建转换" 下拉选项 */
const NEW_CONV_OPTIONS = [
  { key: 'img2svg', label: '图片转 SVG', desc: '上传图片生成矢量图', icon: ImagePlus },
  { key: 'svg2png', label: 'SVG 转 PNG', desc: '导出为位图', icon: FileImage },
  { key: 'upscale', label: 'AI 增强', desc: '放大图片分辨率', icon: Sparkles },
  { key: 'edit', label: 'SVG 编辑', desc: '编辑矢量图形', icon: Pencil },
] as const;

type NewConvType = (typeof NEW_CONV_OPTIONS)[number]['key'];
export default function MyFilesPage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cardWidth, setCardWidth] = useState(260);
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [viewerDownload, setViewerDownload] = useState<string | undefined>();
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [category, setCategory] = useState<CategoryKey>('all');
  // 重命名相关
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [renameTarget, setRenameTarget] = useState<FileItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);
  const [downloadTarget, setDownloadTarget] = useState<FileItem | null>(null);
  const [downloadName, setDownloadName] = useState('');
  const [downloading2, setDownloading2] = useState(false);
  const [newConvOpen, setNewConvOpen] = useState(false);
  const [pickerType, setPickerType] = useState<NewConvType | null>(null);
  const newConvRef = useRef<HTMLDivElement>(null);

  const load = () => {
    setLoading(true);
    getMyFiles()
      .then(setFiles)
      .catch((err) => setError(err instanceof Error ? err.message : '加载失败'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    load();
  }, [token, router]);

  // 点击外部关闭"新建转换"下拉
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (newConvRef.current && !newConvRef.current.contains(e.target as Node)) {
        setNewConvOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // 弹窗里要展示的文件（按类型筛选）
  // 弹窗里要展示的文件（按类型严格筛选）
  // 弹窗里要展示的文件（按 .svg 后缀筛选，因为 format 字段不可靠）
  const pickerFiles = useMemo(() => {
    if (!pickerType) return [];
    const isSvg = (f: FileItem) => f.name && f.name.toLowerCase().endsWith('.svg');
    // SVG 转 PNG / SVG 编辑：只要 .svg 文件
    if (pickerType === 'svg2png' || pickerType === 'edit') {
      return files.filter(isSvg);
    }
    // 图片转 SVG / AI 增强：只要非 .svg 的光栅图
    return files.filter((f) => !isSvg(f));
  }, [files, pickerType]);

  // 选中文件 → 跳转
  const handlePickFileForConv = (f: FileItem) => {
    const type = pickerType;
    setPickerType(null);
    if (!type) return;
    let url = '';
    if (type === 'img2svg') url = `/tools/image-to-svg?tab=img2svg&fileId=${f.id}`;
    else if (type === 'svg2png') url = `/tools/image-to-svg?tab=svg2png&fileId=${f.id}`;
    else if (type === 'upscale') url = `/tools/image-upscale?fileId=${f.id}`;
    else if (type === 'edit') url = `/tools/svg-editor?fileId=${f.id}`;
    router.push(url);
  };
  // 点击外部关闭下拉菜单（mousedown + data-file-menu 判断）
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-file-menu]')) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // 打开重命名对话框
  const handleOpenRename = (f: FileItem) => {
    setRenameTarget(f);
    setRenameValue(f.name);
    setOpenMenuId(null);
  };

  // 提交重命名
  const handleConfirmRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    setRenaming(true);
    try {
      const updated = await renameFile(renameTarget.id, renameValue.trim());
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setRenameTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重命名失败');
    } finally {
      setRenaming(false);
    }
  };


  // 分类过滤后的文件
  const filteredFiles = useMemo(() => {
    if (category === 'all') return files;
    return files.filter((f) => getFileCategory(f) === category);
  }, [files, category]);

  // 每个分类的数量
  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryKey, number> = { all: files.length, SVG: 0, PNG: 0, JPG: 0, OTHER: 0 };
    files.forEach((f) => {
      const cat = getFileCategory(f);
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [files]);

  const totalPages = Math.max(1, Math.ceil(filteredFiles.length / pageSize));
  const pagedFiles = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredFiles.slice(start, start + pageSize);
  }, [filteredFiles, page, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [totalPages, page]);

  // 切换分类时重置页码和选择
  const handleCategoryChange = (key: CategoryKey) => {
    setCategory(key);
    setPage(1);
    setSelected(new Set());
  };

  const handleDeleteOne = async (id: number, name: string) => {
    const ok = await confirm({
      title: '确认删除',
      message: `确认删除「${name}」？`,
      hint: '此操作不可恢复',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await deleteFile(id);
      setFiles((list) => list.filter((f) => f.id !== id));
      setSelected((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleBatchDelete = async () => {
    if (selected.size === 0) return;
    const ok = await confirm({
      title: '确认批量删除',
      message: `确认删除选中的 ${selected.size} 个文件？`,
      hint: '此操作不可恢复',
      danger: true,
      confirmText: '删除',
    });
    if (!ok) return;
    try {
      await batchDeleteFiles(Array.from(selected));
      setFiles((list) => list.filter((f) => !selected.has(f.id)));
      setSelected(new Set());
      setSelectMode(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '批量删除失败');
    }
  };

  const toggleSelect = (id: number) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = pagedFiles.map((f) => f.id);
    const allSelected = pageIds.every((id) => selected.has(id));
    setSelected((s) => {
      const next = new Set(s);
      if (allSelected) {
        pageIds.forEach((id) => next.delete(id));
      } else {
        pageIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleDownload = async (f: FileItem) => {
    try {
      await downloadFile(getDownloadUrl(f), getDownloadFilename(f));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '下载失败');
    }
  };

  // 打开删除对话框
  const handleOpenDelete = (f: FileItem) => {
    setDeleteTarget(f);
    setOpenMenuId(null);
  };

  // 确认删除
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const name = deleteTarget.name;
    setDeleteTarget(null);
    await handleDeleteOne(id, name);
  };

  // 打开下载对话框
  const handleOpenDownload = (f: FileItem) => {
    setDownloadTarget(f);
    setDownloadName(getDownloadFilename(f));
    setOpenMenuId(null);
  };

  // 确认下载（支持选择路径）
  const handleConfirmDownload = async () => {
    if (!downloadTarget || !downloadName.trim()) return;
    const f = downloadTarget;
    const finalName = downloadName.trim();
    setDownloading2(true);
    try {
      const url = getDownloadUrl(f);
      const res = await fetch(url, { credentials: 'omit' });
      if (!res.ok) throw new Error(`下载失败 (${res.status})`);
      const blob = await res.blob();

      // 尝试 showSaveFilePicker（Chrome/Edge）
      if ('showSaveFilePicker' in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: finalName,
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          setDownloadTarget(null);
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') {
            setDownloadTarget(null);
            return;
          }
          // 其他错误降级为普通下载
        }
      }

      // 降级：普通下载
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = finalName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      setDownloadTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '下载失败');
    } finally {
      setDownloading2(false);
    }
  };

  const openViewer = (f: FileItem) => {
    const url = f.svgUrl ? assetUrl(f.svgUrl) : assetUrl(f.originalUrl);
    setViewerSrc(url);
    setViewerDownload(f.svgUrl ? assetUrl(f.svgUrl) : undefined);
  };

  return (
    <>
      <Header />
      <main className="min-h-screen py-12 px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold mb-2">我的文件</h1>
              <p className="text-sm text-[#f2f2f2]/50">
                {loading
                  ? '加载中...'
                  : `共 ${filteredFiles.length} 个文件 · 第 ${page} / ${totalPages} 页${selected.size > 0 ? ` · 已选 ${selected.size}` : ''}`}
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                <ZoomOut className="w-4 h-4 text-[#f2f2f2]/40" />
                <input
                  type="range"
                  min={180}
                  max={420}
                  step={20}
                  value={cardWidth}
                  onChange={(e) => setCardWidth(Number(e.target.value))}
                  className="w-24 accent-[#f9cf00]"
                />
                <ZoomIn className="w-4 h-4 text-[#f2f2f2]/40" />
              </div>

              {selectMode ? (
                <>
                  <button onClick={toggleSelectAllOnPage} className="btn-secondary">
                    {pagedFiles.every((f) => selected.has(f.id)) ? (
                      <><CheckSquare className="w-4 h-4" /> 取消本页</>
                    ) : (
                      <><Square className="w-4 h-4" /> 选择本页</>
                    )}
                  </button>
                  <button
                    onClick={handleBatchDelete}
                    disabled={selected.size === 0}
                    className="btn-primary bg-red-500 hover:bg-red-600 text-white"
                  >
                    <Trash2 className="w-4 h-4" /> 删除 ({selected.size})
                  </button>
                  <button
                    onClick={() => { setSelectMode(false); setSelected(new Set()); }}
                    className="btn-secondary"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  {files.length > 0 && (
                    <button onClick={() => setSelectMode(true)} className="btn-secondary">
                      <Check className="w-4 h-4" /> 批量管理
                    </button>
                  )}
                  <div className="relative" ref={newConvRef}>
                    <button
                      onClick={() => setNewConvOpen((v) => !v)}
                      className="btn-primary flex items-center gap-1.5"
                    >
                      新建转换
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${newConvOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {newConvOpen && (
                      <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden z-50">
                        <div className="p-2">
                          {NEW_CONV_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            return (
                              <button
                                key={opt.key}
                                onClick={() => {
                                  setNewConvOpen(false);
                                  setPickerType(opt.key);
                                }}
                                className="w-full flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors text-left"
                              >
                                <div className="w-9 h-9 rounded-lg bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center shrink-0">
                                  <Icon className="w-4 h-4 text-[#f9cf00]" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm text-white font-medium">{opt.label}</p>
                                  <p className="text-xs text-white/40 mt-0.5">{opt.desc}</p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 分类标签 */}
          {files.length > 0 && (
            <div className="flex items-center gap-2 mb-6 flex-wrap">
              {CATEGORIES.map((cat) => {
                const count = categoryCounts[cat.key] || 0;
                const active = category === cat.key;
                return (
                  <button
                    key={cat.key}
                    onClick={() => handleCategoryChange(cat.key)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                      active
                        ? 'bg-[#f9cf00] text-black'
                        : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {cat.label}
                    <span className={`ml-1.5 text-xs ${active ? 'text-black/60' : 'text-white/40'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400 mb-6">
              {error}
            </div>
          )}

          {!loading && files.length === 0 && (
            <div className="glass-card p-16 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
                <FolderOpen className="w-8 h-8 text-[#f2f2f2]/40" />
              </div>
              <p className="text-[#f2f2f2]/60 mb-4">还没有文件</p>
              <Link href="/tools/image-to-svg" className="btn-primary">去转换一张</Link>
            </div>
          )}

          {!loading && files.length > 0 && filteredFiles.length === 0 && (
            <div className="glass-card p-16 text-center">
              <p className="text-[#f2f2f2]/60">此分类下暂无文件</p>
            </div>
          )}

          <div
            className="grid gap-5"
            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))` }}
          >
            {pagedFiles.map((f) => {
              const isSelected = selected.has(f.id);
              // 优先缩略图（小、快），降级用 SVG / 原图
              const imgSrc = f.thumbnailUrl
                ? assetUrl(f.thumbnailUrl)
                : f.svgUrl
                ? assetUrl(f.svgUrl)
                : assetUrl(f.originalUrl);
              const categoryKey = getFileCategory(f);
              return (
                <div
                  key={f.id}
                  className={`glass-card transition-all ${isSelected ? 'ring-2 ring-[#f9cf00]' : ''}`}
                >
                  <div className="relative aspect-square bg-white/5 border-b border-white/5 overflow-hidden group rounded-t-2xl">
                    <ThumbnailImage
                      src={imgSrc}
                      alt={f.name}
                      fallbackSrc={f.svgUrl ? assetUrl(f.svgUrl) : assetUrl(f.originalUrl)}
                      className={`w-full h-full object-contain cursor-zoom-in transition-all group-hover:scale-[1.02] ${openMenuId === f.id ? 'opacity-30' : ''}`}
                      onClick={() => openViewer(f)}
                    />

                    {!selectMode && (
                      <div
                        className="absolute top-2 left-2 z-20"
                        data-file-menu
                      >
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(openMenuId === f.id ? null : f.id);
                          }}
                          className={`w-8 h-8 rounded-full bg-black/60 backdrop-blur flex items-center justify-center transition-all hover:bg-black/80 ${
                            openMenuId === f.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          title="操作"
                        >
                          <Settings className="w-4 h-4" />
                        </button>
                        {openMenuId === f.id && (
                          <div
                            className="absolute top-full left-0 mt-1 w-32 rounded-lg bg-[#15161a] border border-white/10 shadow-2xl overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => handleOpenRename(f)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:bg-white/5 transition-colors text-left"
                            >
                              <Pencil className="w-3.5 h-3.5" /> 重命名
                            </button>
                            <button
                              onClick={() => handleOpenDownload(f)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:bg-white/5 transition-colors text-left border-t border-white/5"
                            >
                              <Download className="w-3.5 h-3.5" /> 下载
                            </button>
                            <button
                              onClick={() => handleOpenDelete(f)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors text-left border-t border-white/5"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> 删除
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {selectMode && (
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleSelect(f.id); }}
                        className={`absolute top-2 left-2 w-7 h-7 rounded-md flex items-center justify-center border-2 transition-all ${
                          isSelected
                            ? 'bg-[#f9cf00] border-[#f9cf00] text-black'
                            : 'bg-black/40 border-white/40 hover:border-white'
                        }`}
                      >
                        {isSelected && <Check className="w-4 h-4" />}
                      </button>
                    )}

                    {/* 分类徽章 */}
                    <div className="absolute bottom-2 left-2 flex gap-1.5">
                      {categoryKey === 'SVG' && (
                        <div className="px-2 py-0.5 rounded-full bg-[#f9cf00] text-black text-[10px] font-bold">
                          SVG
                        </div>
                      )}
                      {categoryKey === 'PNG' && (
                        <div className="px-2 py-0.5 rounded-full bg-blue-500 text-white text-[10px] font-bold">
                          PNG
                        </div>
                      )}
                      {categoryKey === 'JPG' && (
                        <div className="px-2 py-0.5 rounded-full bg-green-500 text-white text-[10px] font-bold">
                          JPG
                        </div>
                      )}
                      {categoryKey === 'OTHER' && (
                        <div className="px-2 py-0.5 rounded-full bg-gray-500 text-white text-[10px] font-bold">
                          {f.format}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4">
                    <p className="font-medium truncate text-sm mb-1" title={f.name}>{f.name}</p>
                    <p className="text-xs text-[#f2f2f2]/40">
                      {f.format} · {(f.size / 1024).toFixed(1)} KB
                      {f.width && f.height && ` · ${f.width}×${f.height}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredFiles.length > 0 && (
            <div className="mt-10 flex flex-col items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-[#f2f2f2]/60">
                <span>每页显示</span>
                <select
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                  className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[#f2f2f2] text-sm outline-none focus:border-[#f9cf00] transition-colors"
                >
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <option key={n} value={n} className="bg-[#15161a]">{n}</option>
                  ))}
                </select>
                <span>条</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {generatePageNumbers(page, totalPages).map((p, i) =>
                  p === '...' ? (
                    <span key={`e-${i}`} className="px-2 text-[#f2f2f2]/40">...</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p as number)}
                      className={`min-w-[36px] h-9 px-3 rounded-lg text-sm transition-colors ${
                        p === page
                          ? 'bg-[#f9cf00] text-black font-semibold'
                          : 'bg-white/5 border border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {viewerSrc && (
        <ImageViewer
          src={viewerSrc}
          alt="预览"
          downloadUrl={viewerDownload}
          onClose={() => setViewerSrc(null)}
        />
      )}

      {/* 重命名对话框 */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setRenameTarget(null)}
        >
          <div
            className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-semibold text-white text-sm">重命名文件</h3>
              <button
                onClick={() => setRenameTarget(null)}
                className="p-1 rounded text-white/50 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <label className="block text-xs text-white/50 mb-2">新文件名</label>
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); handleConfirmRename(); }
                  if (e.key === 'Escape') { e.preventDefault(); setRenameTarget(null); }
                }}
                autoFocus
                className="w-full px-3 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-[#f9cf00]/50"
              />
            </div>
            <div className="px-5 py-4 border-t border-white/10 flex gap-2 justify-end">
              <button
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-sm hover:bg-white/10 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmRename}
                disabled={renaming || !renameValue.trim()}
                className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#f9cf00]/90 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                {renaming ? '保存中...' : '确定'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 删除确认对话框 */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-semibold text-white text-sm">确认删除</h3>
              <button
                onClick={() => setDeleteTarget(null)}
                className="p-1 rounded text-white/50 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <p className="text-sm text-white/80 break-all">
                确认删除《{deleteTarget.name}》？
              </p>
              <p className="text-xs text-white/40 mt-2">此操作不可恢复</p>
            </div>
            <div className="px-5 py-4 border-t border-white/10 flex gap-2 justify-end">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-sm hover:bg-white/10 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-500/90 transition-colors"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 下载命名对话框 */}
      {downloadTarget && (
        <div
          className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setDownloadTarget(null)}
        >
          <div
            className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-semibold text-white text-sm">下载文件</h3>
              <button
                onClick={() => setDownloadTarget(null)}
                className="p-1 rounded text-white/50 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <label className="block text-xs text-white/50 mb-2">文件名</label>
              <input
                type="text"
                value={downloadName}
                onChange={(e) => setDownloadName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); handleConfirmDownload(); }
                  if (e.key === 'Escape') { e.preventDefault(); setDownloadTarget(null); }
                }}
                autoFocus
                className="w-full px-3 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-[#f9cf00]/50"
              />

            </div>
            <div className="px-5 py-4 border-t border-white/10 flex gap-2 justify-end">
              <button
                onClick={() => setDownloadTarget(null)}
                className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-sm hover:bg-white/10 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleConfirmDownload}
                disabled={downloading2 || !downloadName.trim()}
                className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#f9cf00]/90 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                {downloading2 ? '下载中...' : '下载'}
              </button>
            </div>
          </div>
        </div>
      )}

      {pickerType && (
        <NewConvFilePicker
          files={pickerFiles}
          type={pickerType}
          onPick={handlePickFileForConv}
          onClose={() => setPickerType(null)}
        />
      )}
    </>
  );
}

// ==================== 新建转换 - 文件选择弹窗 ====================

function NewConvFilePicker({
  files,
  type,
  onPick,
  onClose,
}: {
  files: FileItem[];
  type: 'img2svg' | 'svg2png' | 'upscale' | 'edit';
  onPick: (f: FileItem) => void;
  onClose: () => void;
}) {
  const titleMap: Record<string, string> = {
    img2svg: '选择要转换的图片',
    svg2png: '选择要导出的 SVG',
    upscale: '选择要放大的图片',
    edit: '选择要编辑的 SVG',
  };

  return (
    <div
      className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div
        className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-semibold text-white">{titleMap[type]}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded text-white/50 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {files.length === 0 ? (
            <div className="text-center py-16">
              <FolderOpen className="w-12 h-12 text-white/20 mx-auto mb-3" />
              <p className="text-sm text-white/50">还没有符合条件的文件</p>
              <p className="text-xs text-white/30 mt-1">
                {type === 'svg2png' || type === 'edit'
                  ? '去图片转 SVG 生成一些吧'
                  : '去 SVG 工作台创建一个吧'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {files.map((f) => {
                const src = f.thumbnailUrl || f.svgUrl || f.originalUrl;
                return (
                  <button
                    key={f.id}
                    onClick={() => onPick(f)}
                    className="group p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#f9cf00]/50 transition-all text-left"
                  >
                    <div className="aspect-square rounded-lg bg-black/40 mb-2 overflow-hidden flex items-center justify-center">
                      {src ? (
                        <img
                          src={assetUrl(src)}
                          alt={f.name}
                          loading="lazy"
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <FileImage className="w-8 h-8 text-white/20" />
                      )}
                    </div>
                    <p className="text-xs text-white/80 truncate">{f.name}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function generatePageNumbers(current: number, total: number): (number | string)[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | string)[] = [1];
  if (current > 4) pages.push('...');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 3) pages.push('...');
  pages.push(total);
  return pages;
}