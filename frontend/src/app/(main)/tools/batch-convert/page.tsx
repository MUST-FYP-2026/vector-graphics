'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { ImageViewer } from '@/components/image-viewer';
import { toast } from '@/lib/toast-store';
import { useAuthStore } from '@/stores/auth-store';
import { assetUrl, getApiBase } from '@/lib/api/client';
import {
  batchConvertImages,
  downloadBatchZip,
  getBatchConversionStatus,
  type ConversionStatusItem,
} from '@/lib/api/conversion';
import { batchCommitFiles, commitFile } from '@/lib/api/files';
import { downloadFile } from '@/lib/utils';
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FolderCheck,
  FolderPlus,
  Gauge,
  ImagePlus,
  Layers,
  Loader2,
  PenTool,
  Play,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

const BATCH_MODES = {
  standard: {
    label: '标准',
    short: '快速均衡',
    desc: '体积小、速度快，适合批量图标、Logo 与扁平素材',
    params: {
      color_precision: 6,
      layer_difference: 16,
      length_threshold: 4.0,
      filter_speckle: 4,
      max_iterations: 10,
      splice_threshold: 45,
    },
  },
  high: {
    label: '高精度',
    short: '细节优先',
    desc: '保留更丰富的层次与渐变过渡，适合插画与贴纸素材',
    params: {
      color_precision: 8,
      layer_difference: 6,
      length_threshold: 2.0,
      filter_speckle: 4,
      max_iterations: 20,
      splice_threshold: 30,
    },
  },
  ultra: {
    label: '超高清',
    short: '极致还原',
    desc: '最大程度还原色彩与边缘细节，输出体积较大',
    params: {
      color_precision: 8,
      layer_difference: 4,
      length_threshold: 1.5,
      filter_speckle: 2,
      max_iterations: 30,
      splice_threshold: 20,
    },
  },
} as const;

type ModeKey = keyof typeof BATCH_MODES;
const MODE_KEYS: ModeKey[] = ['standard', 'high', 'ultra'];
const MAX_BATCH_FILES = 20;
const MAX_TOTAL_BYTES = 95 * 1024 * 1024; // 留出表单冗余，低于后端 100MB 限制

type ItemStatus = 'queued' | 'uploading' | 'processing' | 'success' | 'failed';

interface BatchTaskItem {
  uid: string;
  file: File;
  previewUrl: string;
  status: ItemStatus;
  progress: number;
  stage: string;
  taskId?: string;
  fileId?: number;
  conversionId?: number;
  svgUrl?: string;
  svgSize?: number;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
  processTimeMs?: number;
  width?: number | null;
  height?: number | null;
  errorMessage?: string;
  saved?: boolean;
  showOriginal?: boolean;
}

function formatBytes(bytes?: number | null) {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDuration(ms?: number | null) {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export default function BatchConvertPage() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);

  const [items, setItems] = useState<BatchTaskItem[]>([]);
  const [mode, setMode] = useState<ModeKey>('standard');
  const [usePreprocess, setUsePreprocess] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customParams, setCustomParams] = useState<Record<string, number>>({
    ...BATCH_MODES.standard.params,
  });

  const [submitting, setSubmitting] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [viewerDownload, setViewerDownload] = useState<string | undefined>();

  const sseMapRef = useRef<Map<string, EventSource>>(new Map());
  const pollTimerRef = useRef<number | null>(null);
  const itemsRef = useRef<BatchTaskItem[]>([]);
  itemsRef.current = items;

  const closeAllStreams = useCallback(() => {
    sseMapRef.current.forEach((es) => es.close());
    sseMapRef.current.clear();
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      closeAllStreams();
      itemsRef.current.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    };
  }, [closeAllStreams]);

  const handleModeChange = (nextMode: ModeKey) => {
    setMode(nextMode);
    setCustomParams({ ...BATCH_MODES[nextMode].params });
  };

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (!acceptedFiles.length) return;
    setItems((prev) => {
      const remainingSlots = MAX_BATCH_FILES - prev.length;
      if (remainingSlots <= 0) {
        toast.error(`单批次最多支持 ${MAX_BATCH_FILES} 张图片`);
        return prev;
      }

      let currentBytes = prev.reduce((sum, it) => sum + it.file.size, 0);
      const next: BatchTaskItem[] = [...prev];
      let skipped = 0;

      for (const f of acceptedFiles.slice(0, remainingSlots)) {
        if (currentBytes + f.size > MAX_TOTAL_BYTES) {
          skipped++;
          continue;
        }
        currentBytes += f.size;
        next.push({
          uid: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
          file: f,
          previewUrl: URL.createObjectURL(f),
          status: 'queued',
          progress: 0,
          stage: '等待提交',
        });
      }

      if (acceptedFiles.length > remainingSlots) {
        toast.info(`已达单次 ${MAX_BATCH_FILES} 张上限，其余文件未加入`);
      } else if (skipped > 0) {
        toast.info(`有 ${skipped} 张图片超出单批次 95MB 体积限制已跳过`);
      }
      return next;
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    accept: {
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/webp': ['.webp'],
    },
  });

  const removeItem = (uid: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.uid === uid);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        if (target.taskId && sseMapRef.current.has(target.taskId)) {
          sseMapRef.current.get(target.taskId)?.close();
          sseMapRef.current.delete(target.taskId);
        }
      }
      return prev.filter((i) => i.uid !== uid);
    });
  };

  const clearAll = () => {
    closeAllStreams();
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    setItems([]);
  };

  const syncBatchStatus = useCallback(async () => {
    const activeConvIds = itemsRef.current
      .filter((it) => it.conversionId && (it.status === 'processing' || it.status === 'uploading'))
      .map((it) => it.conversionId as number);

    if (activeConvIds.length === 0) {
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    try {
      const statusList = await getBatchConversionStatus(activeConvIds);
      const statusMap = new Map<number, ConversionStatusItem>();
      statusList.forEach((s) => statusMap.set(s.id, s));

      setItems((prev) =>
        prev.map((it) => {
          if (!it.conversionId) return it;
          const remote = statusMap.get(it.conversionId);
          if (!remote) return it;

          if (remote.status === 'success') {
            if (it.taskId && sseMapRef.current.has(it.taskId)) {
              sseMapRef.current.get(it.taskId)?.close();
              sseMapRef.current.delete(it.taskId);
            }
            return {
              ...it,
              status: 'success',
              progress: 100,
              stage: '转换完成',
              svgUrl: remote.resultUrl || it.svgUrl,
              svgSize: remote.fileSize ?? it.svgSize,
              pathCount: remote.pathCount ?? it.pathCount,
              nodeCount: remote.nodeCount ?? it.nodeCount,
              colorCount: remote.colorCount ?? it.colorCount,
              processTimeMs: remote.processTimeMs ?? it.processTimeMs,
              width: remote.width,
              height: remote.height,
              errorMessage: undefined,
            };
          }

          if (remote.status === 'failed') {
            if (it.taskId && sseMapRef.current.has(it.taskId)) {
              sseMapRef.current.get(it.taskId)?.close();
              sseMapRef.current.delete(it.taskId);
            }
            return {
              ...it,
              status: 'failed',
              progress: 0,
              stage: '转换失败',
              errorMessage: remote.errorMessage || '矢量化失败',
            };
          }

          if (remote.status === 'processing' && it.progress < 45) {
            return { ...it, status: 'processing', progress: 45, stage: '矢量化计算中' };
          }
          return it;
        })
      );
    } catch {
      // 轮询偶发失败静默忽略，下一次重试
    }
  }, []);

  const ensurePolling = useCallback(() => {
    if (pollTimerRef.current) return;
    pollTimerRef.current = window.setInterval(() => {
      syncBatchStatus();
    }, 1500);
  }, [syncBatchStatus]);

  const subscribeItemSse = useCallback(
    (uid: string, taskId: string) => {
      try {
        const es = new EventSource(`${getApiBase()}/api/sse/progress/${taskId}`);
        sseMapRef.current.set(taskId, es);

        es.addEventListener('progress', (e: MessageEvent) => {
          try {
            const payload = JSON.parse(e.data);
            const pct = typeof payload.percent === 'number' ? payload.percent : 30;
            const stageMap: Record<string, string> = {
              uploading: '上传原图',
              vectorizing: 'VTracer 矢量化中',
              saving: '保存 SVG',
              done: '已完成，拉取指标...',
            };
            setItems((prev) =>
              prev.map((it) =>
                it.uid === uid && it.status !== 'success' && it.status !== 'failed'
                  ? {
                      ...it,
                      status: 'processing',
                      progress: Math.max(it.progress, pct >= 100 ? 96 : pct),
                      stage: stageMap[payload.stage] || '处理中',
                    }
                  : it
              )
            );
            if (pct >= 100) {
              es.close();
              sseMapRef.current.delete(taskId);
              // 立即触发一次批量状态同步拿 resultUrl 和矢量统计
              setTimeout(() => syncBatchStatus(), 150);
            }
          } catch {
            // ignore malformed sse
          }
        });

        es.addEventListener('error', (e: MessageEvent) => {
          if (e.data) {
            try {
              const payload = JSON.parse(e.data);
              setItems((prev) =>
                prev.map((it) =>
                  it.uid === uid
                    ? { ...it, status: 'failed', progress: 0, stage: '转换失败', errorMessage: payload.message || '转换失败' }
                    : it
                )
              );
            } catch {
              // ignore
            }
          }
          es.close();
          sseMapRef.current.delete(taskId);
        });

        es.onerror = () => {
          es.close();
          sseMapRef.current.delete(taskId);
        };
      } catch {
        // SSE 不可用时依靠 batch-status 轮询兜底
      }
    },
    [syncBatchStatus]
  );

  const runBatchForTargets = async (targets: BatchTaskItem[]) => {
    if (!token) {
      toast.info('请先登录后使用批量矢量化');
      router.push('/login?redirect=/tools/batch-convert');
      return;
    }
    if (!targets.length) {
      toast.info('没有待转换的图片');
      return;
    }

    setSubmitting(true);
    const taskIds = targets.map(
      () => `batch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    );
    const uidByIdx = targets.map((t) => t.uid);

    // 标记为上传中并预先建立 SSE 通道
    setItems((prev) =>
      prev.map((it) => {
        const idx = uidByIdx.indexOf(it.uid);
        if (idx < 0) return it;
        return {
          ...it,
          status: 'uploading',
          progress: 8,
          stage: '提交到 RabbitMQ 队列',
          taskId: taskIds[idx],
          errorMessage: undefined,
        };
      })
    );

    targets.forEach((t, idx) => subscribeItemSse(t.uid, taskIds[idx]));

    try {
      const payloadParams: Record<string, unknown> = {
        ...customParams,
        ...(usePreprocess ? { preprocess: true } : {}),
      };
      const resp = await batchConvertImages(
        targets.map((t) => t.file),
        payloadParams,
        taskIds
      );

      setItems((prev) =>
        prev.map((it) => {
          const idx = uidByIdx.indexOf(it.uid);
          if (idx < 0) return it;
          const resItem = resp.items.find((r) => r.index === idx);
          if (!resItem) return it;
          if (resItem.status === 'failed') {
            sseMapRef.current.get(taskIds[idx])?.close();
            sseMapRef.current.delete(taskIds[idx]);
            return {
              ...it,
              status: 'failed',
              progress: 0,
              stage: '提交失败',
              errorMessage: resItem.errorMessage || '提交失败',
            };
          }
          return {
            ...it,
            fileId: resItem.fileId ?? undefined,
            conversionId: resItem.conversionId ?? undefined,
            status: 'processing',
            progress: Math.max(it.progress, 20),
            stage: '队列排队/处理中',
          };
        })
      );

      toast.success(`已提交 ${resp.accepted} 张图片至异步队列${resp.failed > 0 ? `，${resp.failed} 张校验失败` : ''}`);
      ensurePolling();
      setTimeout(() => syncBatchStatus(), 800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '批量提交失败';
      toast.error(msg);
      setItems((prev) =>
        prev.map((it) =>
          uidByIdx.includes(it.uid)
            ? { ...it, status: 'failed', progress: 0, stage: '提交失败', errorMessage: msg }
            : it
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartBatch = () => {
    const targets = items.filter((it) => it.status === 'queued' || it.status === 'failed');
    if (targets.length === 0) {
      // 全部已完成时，允许用当前新参数重新批量转换全部
      runBatchForTargets(items);
    } else {
      runBatchForTargets(targets);
    }
  };

  const handleRetryFailed = () => {
    const failedItems = items.filter((it) => it.status === 'failed');
    runBatchForTargets(failedItems);
  };

  const handleBatchZipDownload = async () => {
    const doneIds = items
      .filter((it) => it.status === 'success' && it.fileId)
      .map((it) => it.fileId as number);
    if (!doneIds.length) {
      toast.info('暂无已完成的 SVG 可打包');
      return;
    }
    setZipping(true);
    try {
      const ts = new Date().toISOString().slice(0, 10);
      await downloadBatchZip(doneIds, `vector-batch-${ts}-${doneIds.length}files.zip`);
      toast.success(`已打包导出 ${doneIds.length} 个 SVG 文件`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '打包下载失败');
    } finally {
      setZipping(false);
    }
  };

  const handleBatchSaveToFiles = async () => {
    const unsavedIds = items
      .filter((it) => it.status === 'success' && it.fileId && !it.saved)
      .map((it) => it.fileId as number);
    if (!unsavedIds.length) {
      toast.info('所有已完成结果均已保存到「我的文件」');
      return;
    }
    setBatchSaving(true);
    try {
      await batchCommitFiles(unsavedIds);
      setItems((prev) =>
        prev.map((it) =>
          it.fileId && unsavedIds.includes(it.fileId) ? { ...it, saved: true } : it
        )
      );
      toast.success(`已将 ${unsavedIds.length} 个矢量文件保存到「我的文件」`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '批量保存失败');
    } finally {
      setBatchSaving(false);
    }
  };

  const handleSaveSingle = async (item: BatchTaskItem) => {
    if (!item.fileId || item.saved) return;
    try {
      await commitFile(item.fileId);
      setItems((prev) =>
        prev.map((it) => (it.uid === item.uid ? { ...it, saved: true } : it))
      );
      toast.success(`已保存 ${item.file.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    }
  };

  const handleDownloadSingle = async (item: BatchTaskItem) => {
    if (!item.svgUrl) return;
    try {
      const base = item.file.name.replace(/\.[^/.]+$/, '');
      await downloadFile(assetUrl(item.svgUrl), `${base}.svg`);
    } catch {
      toast.error('下载失败，请重试');
    }
  };

  const stats = useMemo(() => {
    const total = items.length;
    const done = items.filter((i) => i.status === 'success').length;
    const processing = items.filter((i) => i.status === 'processing' || i.status === 'uploading').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    const totalPaths = items.reduce((acc, i) => acc + (i.pathCount || 0), 0);
    const totalSvgBytes = items.reduce((acc, i) => acc + (i.svgSize || 0), 0);
    const timed = items.filter((i) => i.status === 'success' && (i.processTimeMs || 0) > 0);
    const avgMs = timed.length
      ? Math.round(timed.reduce((acc, i) => acc + (i.processTimeMs || 0), 0) / timed.length)
      : 0;
    const overallProgress =
      total === 0
        ? 0
        : Math.round(items.reduce((acc, i) => acc + (i.status === 'success' ? 100 : i.progress), 0) / total);
    return { total, done, processing, failed, totalPaths, totalSvgBytes, avgMs, overallProgress };
  }, [items]);

  return (
    <>
      <Header />
      <main className="min-h-screen py-10 px-4 sm:px-6 relative overflow-hidden">
        {/* 背景氛围光晕 */}
        <div className="absolute top-0 left-1/4 w-[700px] h-[420px] bg-[#f9cf00]/10 blur-[150px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[380px] bg-cyan-500/10 blur-[130px] rounded-full pointer-events-none" />

        <div className="relative max-w-7xl mx-auto">
          {/* 顶部标题栏 */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-xs font-medium mb-3">
                <Layers className="w-3.5 h-3.5" />
                RabbitMQ 并发队列 · SSE 实时进度 · 服务端流式 ZIP 打包
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white">
                批量图片转 <span className="text-[#f9cf00]">SVG</span> 工作台
              </h1>
              <p className="text-sm sm:text-base text-white/65 mt-2">
                一次拖拽最多 20 张 PNG / JPG / WebP 图像并行矢量化，实时监控每张图的路径数、颜色数与耗时，支持一键打包导出 ZIP。
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href="/tools/image-to-svg"
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm text-white/80 hover:text-white transition-all"
              >
                返回单图精调
              </Link>
              <Link
                href="/tools/svg-benchmark"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-xs sm:text-sm text-cyan-300 font-medium transition-all"
              >
                <Gauge className="w-4 h-4" />
                质量评测与压缩工坊
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 参数与全局操作面板 */}
          <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5 sm:p-6 mb-6 shadow-2xl">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
              {/* 左侧：精度档位与预处理开关 */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="inline-flex rounded-full bg-white/5 border border-white/10 p-1">
                  {MODE_KEYS.map((key) => {
                    const active = mode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleModeChange(key)}
                        className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                          active
                            ? 'bg-[#f9cf00]/20 text-[#f9cf00] border border-[#f9cf00]/50'
                            : 'text-white/70 hover:text-white border border-transparent'
                        }`}
                      >
                        {BATCH_MODES[key].label}
                        <span className="hidden sm:inline text-[11px] opacity-65 ml-1">
                          · {BATCH_MODES[key].short}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 cursor-pointer select-none hover:bg-white/[0.08] transition-colors">
                  <input
                    type="checkbox"
                    checked={usePreprocess}
                    onChange={(e) => setUsePreprocess(e.target.checked)}
                    className="w-4 h-4 accent-[#f9cf00] rounded"
                  />
                  <Sparkles className="w-4 h-4 text-[#f9cf00]" />
                  <span className="text-xs sm:text-sm text-white/90">AI 滤波去噪预处理</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm border transition-all ${
                    showAdvanced
                      ? 'bg-white/15 border-white/25 text-white'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  高级参数
                </button>
              </div>

              {/* 右侧：主执行按钮 */}
              <div className="flex flex-wrap items-center gap-2.5">
                {stats.failed > 0 && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleRetryFailed}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-red-300 text-sm font-medium transition-all disabled:opacity-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    重试失败 ({stats.failed})
                  </button>
                )}

                {items.length > 0 && (
                  <button
                    type="button"
                    disabled={submitting || stats.processing > 0}
                    onClick={clearAll}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white text-sm transition-all disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                    清空
                  </button>
                )}

                <button
                  type="button"
                  disabled={submitting || items.length === 0 || stats.processing > 0}
                  onClick={handleStartBatch}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#f9cf00] hover:bg-[#ffd91a] text-black text-sm font-bold shadow-lg shadow-[#f9cf00]/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {submitting || stats.processing > 0 ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {submitting ? '正在提交队列...' : `并行处理中 (${stats.done}/${stats.total})`}
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      开始批量转换 ({items.length})
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="text-xs text-white/50 mt-3">{BATCH_MODES[mode].desc}</p>

            {/* 展开的高级参数调节 */}
            {showAdvanced && (
              <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { key: 'color_precision', label: '色彩精度 (Bits)', min: 1, max: 8, step: 1 },
                  { key: 'layer_difference', label: '色层阈值', min: 1, max: 64, step: 1 },
                  { key: 'filter_speckle', label: '噪点过滤 (px)', min: 0, max: 32, step: 1 },
                  { key: 'length_threshold', label: '路径平滑度', min: 1, max: 10, step: 0.5 },
                ].map((cfg) => (
                  <div key={cfg.key} className="bg-black/25 rounded-xl p-3 border border-white/5">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-white/70">{cfg.label}</span>
                      <span className="text-[#f9cf00] font-mono font-semibold">
                        {customParams[cfg.key]}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={cfg.min}
                      max={cfg.max}
                      step={cfg.step}
                      value={customParams[cfg.key]}
                      onChange={(e) =>
                        setCustomParams((prev) => ({
                          ...prev,
                          [cfg.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#f9cf00]"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 拖拽上传区域 */}
          <div
            {...getRootProps()}
            className={`rounded-3xl border-2 border-dashed transition-all cursor-pointer p-8 sm:p-10 text-center mb-6 ${
              isDragActive
                ? 'border-[#f9cf00] bg-[#f9cf00]/10 scale-[1.005]'
                : 'border-white/15 bg-white/[0.025] hover:border-[#f9cf00]/50 hover:bg-white/[0.04]'
            }`}
          >
            <input {...getInputProps()} />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center mb-4">
              <ImagePlus className="w-7 h-7 text-[#f9cf00]" />
            </div>
            <p className="text-base sm:text-lg font-semibold text-white">
              {isDragActive ? '松开鼠标即可加入批量队列' : '拖拽多张图片到这里，或点击选择文件'}
            </p>
            <p className="text-xs sm:text-sm text-white/55 mt-1.5">
              支持 PNG / JPG / WebP · 单批次最多 {MAX_BATCH_FILES} 张（总大小 ≤ 95MB）· 已添加 {items.length}/{MAX_BATCH_FILES} 张
            </p>
          </div>

          {/* 实时统计概览 & 批量导出工具条 */}
          {items.length > 0 && (
            <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5 mb-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1">
                  <div className="rounded-xl bg-black/30 border border-white/5 px-3.5 py-2.5">
                    <div className="text-[11px] text-white/50">队列总数</div>
                    <div className="text-lg font-bold text-white">{stats.total}</div>
                  </div>
                  <div className="rounded-xl bg-black/30 border border-white/5 px-3.5 py-2.5">
                    <div className="text-[11px] text-white/50">已完成</div>
                    <div className="text-lg font-bold text-emerald-400">{stats.done}</div>
                  </div>
                  <div className="rounded-xl bg-black/30 border border-white/5 px-3.5 py-2.5">
                    <div className="text-[11px] text-white/50">累计路径数</div>
                    <div className="text-lg font-bold text-[#f9cf00]">
                      {stats.totalPaths > 0 ? stats.totalPaths.toLocaleString() : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/30 border border-white/5 px-3.5 py-2.5">
                    <div className="text-[11px] text-white/50">SVG 总输出</div>
                    <div className="text-lg font-bold text-cyan-300">
                      {formatBytes(stats.totalSvgBytes)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/30 border border-white/5 px-3.5 py-2.5 col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-white/50 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> 平均耗时
                    </div>
                    <div className="text-lg font-bold text-white">{formatDuration(stats.avgMs)}</div>
                  </div>
                </div>

                {/* 批量产出动作 */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={stats.done === 0 || batchSaving}
                    onClick={handleBatchSaveToFiles}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 text-sm font-medium transition-all disabled:opacity-40"
                  >
                    {batchSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FolderPlus className="w-4 h-4" />
                    )}
                    批量存入「我的文件」
                  </button>

                  <button
                    type="button"
                    disabled={stats.done === 0 || zipping}
                    onClick={handleBatchZipDownload}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f9cf00]/15 hover:bg-[#f9cf00] hover:text-black border border-[#f9cf00]/45 text-[#f9cf00] text-sm font-semibold transition-all disabled:opacity-40"
                  >
                    {zipping ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Archive className="w-4 h-4" />
                    )}
                    打包导出 ZIP ({stats.done})
                  </button>
                </div>
              </div>

              {/* 总进度条 */}
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#f9cf00] via-amber-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${stats.overallProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* 任务卡片网格 */}
          {items.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {items.map((item) => {
                const displaySrc =
                  item.status === 'success' && item.svgUrl && !item.showOriginal
                    ? assetUrl(item.svgUrl)
                    : item.previewUrl;

                return (
                  <div
                    key={item.uid}
                    className="group rounded-2xl backdrop-blur-xl bg-white/[0.035] border border-white/10 hover:border-white/20 overflow-hidden flex flex-col transition-all"
                  >
                    {/* 预览图区 */}
                    <div className="relative h-48 bg-[radial-gradient(#ffffff18_1px,transparent_1px)] [background-size:14px_14px] bg-[#0e1015] flex items-center justify-center p-3 overflow-hidden">
                      <img
                        src={displaySrc}
                        alt={item.file.name}
                        className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                      />

                      {/* 状态徽章 */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        {item.status === 'queued' && (
                          <span className="px-2.5 py-1 rounded-full bg-black/70 border border-white/15 text-[11px] text-white/80">
                            待转换
                          </span>
                        )}
                        {(item.status === 'uploading' || item.status === 'processing') && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f9cf00]/20 border border-[#f9cf00]/40 text-[11px] text-[#f9cf00]">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            {item.stage} {item.progress}%
                          </span>
                        )}
                        {item.status === 'success' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            {item.showOriginal ? '原图预览' : 'SVG 矢量'}
                          </span>
                        )}
                        {item.status === 'failed' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/20 border border-red-400/40 text-[11px] text-red-300">
                            <XCircle className="w-3 h-3" />
                            失败
                          </span>
                        )}
                      </div>

                      {/* 右上角快捷按钮 */}
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        {item.status === 'success' && item.svgUrl && (
                          <>
                            <button
                              type="button"
                              title="切换原图 / SVG 对比"
                              onClick={() =>
                                setItems((prev) =>
                                  prev.map((it) =>
                                    it.uid === item.uid ? { ...it, showOriginal: !it.showOriginal } : it
                                  )
                                )
                              }
                              className="px-2 py-1 rounded-lg bg-black/70 hover:bg-black text-[11px] text-white/85 border border-white/15 transition-colors"
                            >
                              {item.showOriginal ? '看 SVG' : '看原图'}
                            </button>
                            <button
                              type="button"
                              title="放大查看"
                              onClick={() => {
                                setViewerSrc(displaySrc);
                                setViewerDownload(
                                  item.showOriginal
                                    ? item.file.name
                                    : `${item.file.name.replace(/\.[^/.]+$/, '')}.svg`
                                );
                              }}
                              className="p-1.5 rounded-lg bg-black/70 hover:bg-black text-white/85 border border-white/15 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {item.status !== 'processing' && item.status !== 'uploading' && (
                          <button
                            type="button"
                            title="移除"
                            onClick={() => removeItem(item.uid)}
                            className="p-1.5 rounded-lg bg-black/70 hover:bg-red-500/80 text-white/80 hover:text-white border border-white/15 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* 卡片底部细进度条 */}
                      {(item.status === 'uploading' || item.status === 'processing') && (
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/10">
                          <div
                            className="h-full bg-[#f9cf00] transition-all duration-300"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      )}
                    </div>

                    {/* 详情与操作区 */}
                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate" title={item.file.name}>
                            {item.file.name}
                          </p>
                          <p className="text-[11px] text-white/50 mt-0.5">
                            原图 {formatBytes(item.file.size)}
                            {item.svgSize ? ` → SVG ${formatBytes(item.svgSize)}` : ''}
                            {item.processTimeMs ? ` · ${formatDuration(item.processTimeMs)}` : ''}
                          </p>
                        </div>
                      </div>

                      {item.status === 'success' && (
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg bg-black/30 border border-white/5 py-1.5 px-1">
                            <div className="text-[10px] text-white/45">路径数</div>
                            <div className="text-xs font-mono font-semibold text-[#f9cf00]">
                              {item.pathCount != null ? item.pathCount.toLocaleString() : '—'}
                            </div>
                          </div>
                          <div className="rounded-lg bg-black/30 border border-white/5 py-1.5 px-1">
                            <div className="text-[10px] text-white/45">节点数</div>
                            <div className="text-xs font-mono font-semibold text-white/90">
                              {item.nodeCount != null ? item.nodeCount.toLocaleString() : '—'}
                            </div>
                          </div>
                          <div className="rounded-lg bg-black/30 border border-white/5 py-1.5 px-1">
                            <div className="text-[10px] text-white/45">颜色数</div>
                            <div className="text-xs font-mono font-semibold text-cyan-300">
                              {item.colorCount != null ? item.colorCount : '—'}
                            </div>
                          </div>
                        </div>
                      )}

                      {item.status === 'failed' && item.errorMessage && (
                        <p className="text-xs text-red-300/90 bg-red-500/10 border border-red-400/20 rounded-lg px-2.5 py-1.5">
                          {item.errorMessage}
                        </p>
                      )}

                      {item.status === 'success' && item.svgUrl && (
                        <div className="mt-auto pt-2 border-t border-white/5 flex items-center justify-between gap-1.5 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadSingle(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#f9cf00] hover:text-black text-xs text-white font-medium transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              SVG
                            </button>
                            <button
                              type="button"
                              disabled={item.saved}
                              onClick={() => handleSaveSingle(item)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                item.saved
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 cursor-default'
                                  : 'bg-white/5 hover:bg-white/15 text-white/80'
                              }`}
                            >
                              {item.saved ? (
                                <>
                                  <FolderCheck className="w-3.5 h-3.5" />
                                  已存
                                </>
                              ) : (
                                <>
                                  <FolderPlus className="w-3.5 h-3.5" />
                                  保存
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {item.fileId && (
                              <Link
                                href={`/tools/svg-editor?fileId=${item.fileId}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-xs text-white/75 hover:text-white transition-colors"
                                title="送入 SVG 编辑器"
                              >
                                <PenTool className="w-3 h-3" />
                                编辑
                              </Link>
                            )}
                            {item.fileId && (
                              <Link
                                href={`/tools/svg-benchmark?fileId=${item.fileId}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-xs text-cyan-300 transition-colors"
                                title="送入质量评测与压缩优化台"
                              >
                                <Gauge className="w-3 h-3" />
                                压缩/评测
                              </Link>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {viewerSrc && (
        <ImageViewer
          src={viewerSrc}
          downloadFilename={viewerDownload}
          onClose={() => setViewerSrc(null)}
        />
      )}
    </>
  );
}
