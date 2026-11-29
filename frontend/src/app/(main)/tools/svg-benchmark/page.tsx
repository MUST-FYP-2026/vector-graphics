'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import {
  SplitCompareViewport,
  type CompareViewMode,
} from '@/components/tools/split-compare-viewport';
import { toast } from '@/lib/toast-store';
import { useAuthStore } from '@/stores/auth-store';
import { assetUrl } from '@/lib/api/client';
import {
  checkSupersvgHealth,
  convertImage,
  convertImageSuperSvg,
  getConversionById,
  optimizeSvgServer,
} from '@/lib/api/conversion';
import { getMyFiles, saveSvg } from '@/lib/api/files';
import type { FileItem } from '@/types/api';
import {
  analyzeSvgText,
  DEMO_BENCHMARK_COARSE_SVG,
  DEMO_VERBOSE_SVG,
  OPTIMIZE_PRESETS,
  optimizeSvgClient,
  type ClientOptimizeOptions,
} from '@/lib/utils/svg-optimizer';
import {
  evaluatePairQuality,
  type ImageQualityMetrics,
} from '@/lib/utils/image-metrics';
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Cpu,
  Download,
  FileCode,
  FileSpreadsheet,
  Film,
  FolderOpen,
  Gauge,
  ImagePlus,
  Layers,
  Loader2,
  PenTool,
  Play,
  Save,
  Server,
  Sparkles,
  Zap,
} from 'lucide-react';

interface BenchmarkEntry {
  id: string;
  label: string;
  engine: string;
  svgText: string;
  processTimeMs: number | null;
  bytes: number;
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  metrics: ImageQualityMetrics;
  refPreviewUrl: string;
  targetPreviewUrl: string;
}

interface EngineCandidate {
  id: string;
  label: string;
  engine: 'vtracer' | 'supersvg';
  params: Record<string, unknown>;
  desc: string;
}

const ENGINE_CANDIDATES: EngineCandidate[] = [
  {
    id: 'vtracer-standard',
    label: 'VTracer 标准档',
    engine: 'vtracer',
    params: {
      color_precision: 6,
      layer_difference: 16,
      length_threshold: 4.0,
      filter_speckle: 4,
      max_iterations: 10,
      splice_threshold: 45,
    },
    desc: '本机 CPU 秒级 · 轻量紧凑',
  },
  {
    id: 'vtracer-high',
    label: 'VTracer 高精度',
    engine: 'vtracer',
    params: {
      color_precision: 8,
      layer_difference: 6,
      length_threshold: 2.0,
      filter_speckle: 4,
      max_iterations: 20,
      splice_threshold: 30,
    },
    desc: '本机 CPU · 高细节还原',
  },
  {
    id: 'vtracer-preprocess',
    label: 'VTracer + AI 滤波',
    engine: 'vtracer',
    params: {
      color_precision: 7,
      layer_difference: 10,
      length_threshold: 2.5,
      filter_speckle: 6,
      max_iterations: 16,
      splice_threshold: 35,
      preprocess: true,
    },
    desc: 'OpenCV 导向滤波 + LAB 量化去噪',
  },
  {
    id: 'supersvg-fast',
    label: 'SuperSVG 云 GPU',
    engine: 'supersvg',
    params: { path_num: 1200, optimize_iter: 40, refine_paths_per_segment: 20 },
    desc: 'AutoDL RTX 4090D 可微渲染（需云机在线）',
  },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SvgBenchmarkInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = useAuthStore((s) => s.token);

  const initialTab = searchParams.get('tab') === 'optimizer' ? 'optimizer' : 'benchmark';
  const fileIdParam = searchParams.get('fileId');

  const [activeTab, setActiveTab] = useState<'benchmark' | 'optimizer'>(initialTab);

  // ==================== Benchmark 状态 ====================
  const [refFile, setRefFile] = useState<File | null>(null);
  const [refUrl, setRefUrl] = useState<string>('');
  const [refLabel, setRefLabel] = useState<string>('参考原图');
  const [selectedEngines, setSelectedEngines] = useState<string[]>([
    'vtracer-standard',
    'vtracer-high',
    'vtracer-preprocess',
  ]);
  const [supersvgOnline, setSupersvgOnline] = useState(false);
  const [runningBenchmark, setRunningBenchmark] = useState(false);
  const [benchProgressText, setBenchProgressText] = useState('');
  const [entries, setEntries] = useState<BenchmarkEntry[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string>('');
  const [benchViewMode, setBenchViewMode] = useState<CompareViewMode>('split');
  const [benchHeatmapGain, setBenchHeatmapGain] = useState(3.0);
  const [recomputingBench, setRecomputingBench] = useState(false);

  // ==================== Optimizer 状态 ====================
  const [optSourceName, setOptSourceName] = useState('aurora-emblem.svg');
  const [optRawSvg, setOptRawSvg] = useState<string>(DEMO_VERBOSE_SVG);
  const [optOptions, setOptOptions] = useState<ClientOptimizeOptions>({
    ...OPTIMIZE_PRESETS.balanced.options,
  });
  const [optServerOverride, setOptServerOverride] = useState<{
    svg: string;
    rules: string[];
  } | null>(null);
  const [optServerLoading, setOptServerLoading] = useState(false);
  const [optViewMode, setOptViewMode] = useState<CompareViewMode>('split');
  const [optHeatmapGain, setOptHeatmapGain] = useState(4.0);
  const [optQuality, setOptQuality] = useState<
    (ImageQualityMetrics & { refPreviewUrl: string; targetPreviewUrl: string }) | null
  >(null);
  const [optEvaluating, setOptEvaluating] = useState(false);
  const [showCodeDiff, setShowCodeDiff] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [savingOpt, setSavingOpt] = useState(false);

  // 我的文件弹窗
  const [myFilesOpen, setMyFilesOpen] = useState<'benchmark' | 'optimizer' | null>(null);
  const [myFiles, setMyFiles] = useState<FileItem[]>([]);
  const [loadingMyFiles, setLoadingMyFiles] = useState(false);

  const refObjUrlRef = useRef<string | null>(null);

  // 探测云端 SuperSVG 是否在线
  useEffect(() => {
    const controller = new AbortController();
    checkSupersvgHealth(controller.signal)
      .then((res) => setSupersvgOnline(Boolean(res?.available)))
      .catch(() => setSupersvgOnline(false));
    return () => controller.abort();
  }, []);

  // 清理 ObjectURL
  useEffect(() => {
    return () => {
      if (refObjUrlRef.current) URL.revokeObjectURL(refObjUrlRef.current);
    };
  }, []);

  // 内置演示基准测试：自动光栅化内置原版精细 SVG 作为参考，对比「粗粒度多边形方案」vs「精细贝塞尔方案」vs「均衡瘦身方案」
  const loadBuiltInDemo = useCallback(async () => {
    setRecomputingBench(true);
    try {
      const balancedSvg = optimizeSvgClient(DEMO_VERBOSE_SVG, OPTIMIZE_PRESETS.balanced.options).optimizedSvg;
      const candidates = [
        {
          id: 'demo-coarse',
          label: '低精度多边形近似（模拟标准档）',
          engine: 'VTracer Fast (Demo)',
          svgText: DEMO_BENCHMARK_COARSE_SVG,
          processTimeMs: 420,
        },
        {
          id: 'demo-balanced',
          label: '贝塞尔精细 + 压缩瘦身方案',
          engine: 'VTracer + Optimizer',
          svgText: balancedSvg,
          processTimeMs: 1180,
        },
        {
          id: 'demo-verbose',
          label: '未压缩原始冗余导出（基线）',
          engine: 'Raw Vector Export',
          svgText: DEMO_VERBOSE_SVG,
          processTimeMs: 1650,
        },
      ];

      const evaluated: BenchmarkEntry[] = [];
      for (const c of candidates) {
        const res = await evaluatePairQuality(
          { svgText: DEMO_VERBOSE_SVG },
          { svgText: c.svgText },
          { maxSide: 512, heatmapGain: benchHeatmapGain }
        );
        const stats = analyzeSvgText(c.svgText);
        evaluated.push({
          id: c.id,
          label: c.label,
          engine: c.engine,
          svgText: c.svgText,
          processTimeMs: c.processTimeMs,
          bytes: stats.bytes,
          pathCount: stats.pathCount,
          nodeCount: stats.nodeCount,
          colorCount: stats.colorCount,
          metrics: res,
          refPreviewUrl: res.refPreviewUrl,
          targetPreviewUrl: res.targetPreviewUrl,
        });
      }
      setRefLabel('参考基准图像 (512×512)');
      setRefUrl(evaluated[0].refPreviewUrl);
      setEntries(evaluated);
      setActiveEntryId(evaluated[0].id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载内置对比样例失败');
    } finally {
      setRecomputingBench(false);
    }
  }, [benchHeatmapGain]);

  // 首次挂载时：如果有 ?fileId= 则载入对应文件，否则载入内置演示样例
  useEffect(() => {
    let cancelled = false;
    async function initFromFileId() {
      if (!fileIdParam || !token) {
        if (!cancelled) await loadBuiltInDemo();
        return;
      }
      try {
        const list = await getMyFiles();
        const found = list.find((f) => String(f.id) === fileIdParam);
        if (!found || !found.svgUrl) {
          if (!cancelled) await loadBuiltInDemo();
          return;
        }
        const svgResp = await fetch(assetUrl(found.svgUrl));
        const svgText = await svgResp.text();
        if (cancelled) return;

        setOptSourceName(found.name.endsWith('.svg') ? found.name : `${found.name}.svg`);
        setOptRawSvg(svgText);
        setOptServerOverride(null);

        // 如果原图和 SVG 都存在，自动跑一次原图 vs SVG 评测
        const refSrc = found.originalUrl && found.originalUrl !== found.svgUrl
          ? { url: assetUrl(found.originalUrl) }
          : { svgText };
        const evalRes = await evaluatePairQuality(refSrc, { svgText }, { maxSide: 512, heatmapGain: 3.0 });
        const stats = analyzeSvgText(svgText);
        const entry: BenchmarkEntry = {
          id: `file-${found.id}`,
          label: found.name,
          engine: found.source === 'convert' ? 'VTracer / 云端矢量' : 'SVG 作品',
          svgText,
          processTimeMs: null,
          bytes: stats.bytes,
          pathCount: stats.pathCount,
          nodeCount: stats.nodeCount,
          colorCount: stats.colorCount,
          metrics: evalRes,
          refPreviewUrl: evalRes.refPreviewUrl,
          targetPreviewUrl: evalRes.targetPreviewUrl,
        };
        setRefLabel(found.originalUrl !== found.svgUrl ? `${found.name}（原图）` : found.name);
        setRefUrl(evalRes.refPreviewUrl);
        setEntries([entry]);
        setActiveEntryId(entry.id);
      } catch {
        if (!cancelled) await loadBuiltInDemo();
      }
    }
    initFromFileId();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileIdParam]);

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === activeEntryId) || entries[0] || null,
    [entries, activeEntryId]
  );

  // 当热力图灵敏度变化时，重新计算当前激活条目的热力图
  const handleBenchGainChange = async (nextGain: number) => {
    setBenchHeatmapGain(nextGain);
    if (!activeEntry) return;
    setRecomputingBench(true);
    try {
      const refSrc = refUrl ? { url: refUrl } : { svgText: DEMO_VERBOSE_SVG };
      const res = await evaluatePairQuality(
        refSrc,
        { svgText: activeEntry.svgText },
        { maxSide: 512, heatmapGain: nextGain }
      );
      setEntries((prev) =>
        prev.map((item) =>
          item.id === activeEntry.id
            ? { ...item, metrics: res, refPreviewUrl: res.refPreviewUrl, targetPreviewUrl: res.targetPreviewUrl }
            : item
        )
      );
    } finally {
      setRecomputingBench(false);
    }
  };

  // 上传参考原图用于多引擎对比
  const onDropBenchmarkRef = useCallback((accepted: File[]) => {
    const f = accepted[0];
    if (!f) return;
    if (refObjUrlRef.current) URL.revokeObjectURL(refObjUrlRef.current);
    const objUrl = URL.createObjectURL(f);
    refObjUrlRef.current = objUrl;
    setRefFile(f);
    setRefUrl(objUrl);
    setRefLabel(f.name);
    toast.success(`已载入参考原图：${f.name}，点击「运行多引擎对比实验」开始评测`);
  }, []);

  const benchDropzone = useDropzone({
    onDrop: onDropBenchmarkRef,
    multiple: false,
    accept: {
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/webp': ['.webp'],
    },
  });

  // 轮询异步转换任务直到完成
  const waitForConversionSvg = async (conversionId: number, fallbackUrl?: string | null) => {
    if (fallbackUrl) {
      const r = await fetch(assetUrl(fallbackUrl));
      return { svgText: await r.text(), processTimeMs: null as number | null };
    }
    const deadline = Date.now() + 180_000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1200));
      const status = await getConversionById(conversionId);
      if (status.status === 'success' && status.resultUrl) {
        const r = await fetch(assetUrl(status.resultUrl));
        return {
          svgText: await r.text(),
          processTimeMs: status.processTimeMs ?? null,
        };
      }
      if (status.status === 'failed') {
        throw new Error(status.errorMessage || '矢量化任务失败');
      }
    }
    throw new Error('转换超时');
  };

  // 运行真实多引擎 / 多档位横向对比实验
  const handleRunMultiEngineBenchmark = async () => {
    if (!refFile) {
      toast.info('请先上传一张参考位图（PNG / JPG / WebP）');
      return;
    }
    if (!token) {
      toast.info('请先登录后运行后端多引擎矢量化对比');
      router.push('/login?redirect=/tools/svg-benchmark');
      return;
    }
    const chosen = ENGINE_CANDIDATES.filter((c) => selectedEngines.includes(c.id));
    if (!chosen.length) {
      toast.info('请至少勾选一个对比方案');
      return;
    }

    setRunningBenchmark(true);
    const newEntries: BenchmarkEntry[] = [];

    try {
      for (let i = 0; i < chosen.length; i++) {
        const cand = chosen[i];
        setBenchProgressText(`(${i + 1}/${chosen.length}) 正在执行「${cand.label}」...`);
        const t0 = performance.now();
        try {
          let svgText = '';
          let processTimeMs: number | null = null;
          if (cand.engine === 'supersvg') {
            const resp = await convertImageSuperSvg(refFile, cand.params);
            if (resp.status === 'failed' || !resp.svgUrl) {
              throw new Error(resp.message || 'SuperSVG 转换失败');
            }
            const r = await fetch(assetUrl(resp.svgUrl));
            svgText = await r.text();
            processTimeMs = resp.processTimeMs ?? Math.round(performance.now() - t0);
          } else {
            const resp = await convertImage(refFile, cand.params);
            const done = await waitForConversionSvg(resp.conversionId, resp.svgUrl);
            svgText = done.svgText;
            processTimeMs = done.processTimeMs ?? Math.round(performance.now() - t0);
          }

          setBenchProgressText(`(${i + 1}/${chosen.length}) 正在计算「${cand.label}」PSNR / SSIM...`);
          const evalRes = await evaluatePairQuality(
            { url: refUrl },
            { svgText },
            { maxSide: 512, heatmapGain: benchHeatmapGain }
          );
          const stats = analyzeSvgText(svgText);
          newEntries.push({
            id: `${cand.id}-${Date.now()}`,
            label: cand.label,
            engine: cand.engine === 'supersvg' ? 'SuperSVG (GPU)' : 'VTracer (CPU)',
            svgText,
            processTimeMs,
            bytes: stats.bytes,
            pathCount: stats.pathCount,
            nodeCount: stats.nodeCount,
            colorCount: stats.colorCount,
            metrics: evalRes,
            refPreviewUrl: evalRes.refPreviewUrl,
            targetPreviewUrl: evalRes.targetPreviewUrl,
          });
        } catch (err) {
          toast.error(`${cand.label} 失败：${err instanceof Error ? err.message : '未知错误'}`);
        }
      }

      if (newEntries.length > 0) {
        setEntries(newEntries);
        setActiveEntryId(newEntries[0].id);
        toast.success(`多引擎横向评测完成，共生成 ${newEntries.length} 组量化指标`);
      }
    } finally {
      setRunningBenchmark(false);
      setBenchProgressText('');
    }
  };

  // 上传本地自定义 SVG 加入对比榜单
  const handleAddCustomSvgToBenchmark = async (file: File) => {
    try {
      const svgText = await file.text();
      if (!svgText.toLowerCase().includes('<svg')) {
        toast.error('不是有效的 SVG 文件');
        return;
      }
      setRecomputingBench(true);
      const refSrc = refUrl ? { url: refUrl } : { svgText };
      const evalRes = await evaluatePairQuality(refSrc, { svgText }, { maxSide: 512, heatmapGain: benchHeatmapGain });
      const stats = analyzeSvgText(svgText);
      const entry: BenchmarkEntry = {
        id: `custom-${Date.now()}`,
        label: file.name,
        engine: '自定义导入 SVG',
        svgText,
        processTimeMs: null,
        bytes: stats.bytes,
        pathCount: stats.pathCount,
        nodeCount: stats.nodeCount,
        colorCount: stats.colorCount,
        metrics: evalRes,
        refPreviewUrl: evalRes.refPreviewUrl,
        targetPreviewUrl: evalRes.targetPreviewUrl,
      };
      setEntries((prev) => [entry, ...prev]);
      setActiveEntryId(entry.id);
      toast.success(`已将 ${file.name} 加入横向对比榜单`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '载入对比 SVG 失败');
    } finally {
      setRecomputingBench(false);
    }
  };

  // 导出 Markdown 论文实验表
  const handleCopyMarkdownReport = async () => {
    if (!entries.length) return;
    const header = `| 方案名称 | 引擎 | PSNR (dB) ↑ | SSIM ↑ | 像素匹配率 ↑ | 路径数 ↓ | 节点数 ↓ | 体积 (KB) ↓ | 耗时 (ms) |`;
    const sep = `|---|---|---:|---:|---:|---:|---:|---:|---:|`;
    const rows = entries.map(
      (e) =>
        `| ${e.label} | ${e.engine} | ${e.metrics.psnr.toFixed(2)} | ${e.metrics.ssim.toFixed(4)} | ${e.metrics.matchRate.toFixed(1)}% | ${e.pathCount} | ${e.nodeCount} | ${(e.bytes / 1024).toFixed(2)} | ${e.processTimeMs ?? '—'} |`
    );
    const md = [header, sep, ...rows].join('\n');
    await navigator.clipboard.writeText(md);
    toast.success('已复制 Markdown 实验对比表格，可直接粘贴至论文或文档');
  };

  // 导出 CSV 报表
  const handleExportCsvReport = () => {
    if (!entries.length) return;
    const cols = ['方案名称', '引擎', 'PSNR(dB)', 'SSIM', 'MAE', 'RMSE', '匹配率(%)', '路径数', '节点数', '颜色数', '体积(Bytes)', '耗时(ms)'];
    const lines = [
      cols.join(','),
      ...entries.map((e) =>
        [
          `"${e.label.replace(/"/g, '""')}"`,
          `"${e.engine}"`,
          e.metrics.psnr,
          e.metrics.ssim,
          e.metrics.mae,
          e.metrics.rmse,
          e.metrics.matchRate,
          e.pathCount,
          e.nodeCount,
          e.colorCount,
          e.bytes,
          e.processTimeMs ?? '',
        ].join(',')
      ),
    ];
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vector-benchmark-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ==================== SVG 压缩优化工坊逻辑 ====================
  const clientOptResult = useMemo(
    () => optimizeSvgClient(optRawSvg, optOptions),
    [optRawSvg, optOptions]
  );

  const effectiveOptimizedSvg = optServerOverride?.svg ?? clientOptResult.optimizedSvg;
  const effectiveRules = optServerOverride?.rules ?? clientOptResult.appliedRules;
  const effectiveOptStats = useMemo(() => {
    if (!optServerOverride) return clientOptResult;
    const original = analyzeSvgText(optRawSvg);
    const optimized = analyzeSvgText(optServerOverride.svg);
    const savedBytes = original.bytes - optimized.bytes;
    const reductionPercent =
      original.bytes > 0 ? Number(((savedBytes / original.bytes) * 100).toFixed(2)) : 0;
    return {
      optimizedSvg: optServerOverride.svg,
      original,
      optimized,
      savedBytes,
      reductionPercent,
      appliedRules: optServerOverride.rules,
    };
  }, [optServerOverride, clientOptResult, optRawSvg]);

  // 压缩前后视觉保真度自动校验（防抖 280ms）
  useEffect(() => {
    if (activeTab !== 'optimizer' || !optRawSvg || !effectiveOptimizedSvg) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setOptEvaluating(true);
      try {
        const res = await evaluatePairQuality(
          { svgText: optRawSvg },
          { svgText: effectiveOptimizedSvg },
          { maxSide: 512, heatmapGain: optHeatmapGain }
        );
        if (!cancelled) setOptQuality(res);
      } catch {
        // ignore render error on malformed svg
      } finally {
        if (!cancelled) setOptEvaluating(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab, optRawSvg, effectiveOptimizedSvg, optHeatmapGain]);

  const handleServerDeepOptimize = async () => {
    if (!optRawSvg.trim()) return;
    setOptServerLoading(true);
    try {
      const resp = await optimizeSvgServer({
        svgContent: optRawSvg,
        precision: optOptions.precision,
        removeCommentsAndMetadata: optOptions.removeCommentsAndMetadata,
        shortenColors: optOptions.shortenColors,
        removeDefaultAttrs: optOptions.removeDefaultAttrs,
        removeEmptyContainers: optOptions.removeEmptyContainers,
        minifyWhitespace: optOptions.minifyWhitespace,
      });
      setOptServerOverride({
        svg: resp.optimizedSvg,
        rules: resp.appliedRules,
      });
      toast.success(`服务端安全清洗与压缩完成，瘦身 ${resp.reductionPercent}%`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '服务端优化失败');
    } finally {
      setOptServerLoading(false);
    }
  };

  const handleDownloadOptimizedSvg = () => {
    const blob = new Blob([effectiveOptimizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = optSourceName.replace(/\.svg$/i, '');
    a.download = `${base}.min.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveOptimizedToCloud = async () => {
    if (!token) {
      toast.info('请先登录后保存到「我的文件」');
      router.push('/login?redirect=/tools/svg-benchmark?tab=optimizer');
      return;
    }
    setSavingOpt(true);
    try {
      const base = optSourceName.replace(/\.svg$/i, '');
      const saved = await saveSvg(`${base}-optimized`, effectiveOptimizedSvg);
      toast.success(`已保存到「我的文件」（ID: ${saved.id}）`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingOpt(false);
    }
  };

  const handleCopyOptimizedCode = async () => {
    await navigator.clipboard.writeText(effectiveOptimizedSvg);
    setCopiedCode(true);
    toast.success('已复制优化后的 SVG 源码');
    setTimeout(() => setCopiedCode(false), 1800);
  };

  // 打开「我的文件」选择器
  const openMyFilesModal = async (target: 'benchmark' | 'optimizer') => {
    if (!token) {
      toast.info('请先登录后从「我的文件」载入');
      return;
    }
    setMyFilesOpen(target);
    setLoadingMyFiles(true);
    try {
      const list = await getMyFiles();
      setMyFiles(list.filter((f) => Boolean(f.svgUrl)));
    } catch {
      toast.error('获取文件列表失败');
    } finally {
      setLoadingMyFiles(false);
    }
  };

  const handleSelectMyFile = async (f: FileItem) => {
    if (!f.svgUrl) return;
    try {
      const r = await fetch(assetUrl(f.svgUrl));
      const svgText = await r.text();
      if (myFilesOpen === 'optimizer') {
        setOptSourceName(f.name.endsWith('.svg') ? f.name : `${f.name}.svg`);
        setOptRawSvg(svgText);
        setOptServerOverride(null);
        toast.success(`已载入 ${f.name} 到压缩优化工坊`);
      } else {
        setRecomputingBench(true);
        const hasDistinctOriginal = f.originalUrl && f.originalUrl !== f.svgUrl;
        const refSrc = hasDistinctOriginal ? { url: assetUrl(f.originalUrl) } : refUrl ? { url: refUrl } : { svgText };
        const evalRes = await evaluatePairQuality(refSrc, { svgText }, { maxSide: 512, heatmapGain: benchHeatmapGain });
        const stats = analyzeSvgText(svgText);
        if (hasDistinctOriginal) {
          setRefLabel(`${f.name}（原图）`);
          setRefUrl(evalRes.refPreviewUrl);
        }
        const entry: BenchmarkEntry = {
          id: `my-${f.id}-${Date.now()}`,
          label: f.name,
          engine: f.source === 'convert' ? 'VTracer 云端记录' : '我的 SVG 文件',
          svgText,
          processTimeMs: null,
          bytes: stats.bytes,
          pathCount: stats.pathCount,
          nodeCount: stats.nodeCount,
          colorCount: stats.colorCount,
          metrics: evalRes,
          refPreviewUrl: evalRes.refPreviewUrl,
          targetPreviewUrl: evalRes.targetPreviewUrl,
        };
        setEntries((prev) => [entry, ...prev]);
        setActiveEntryId(entry.id);
        toast.success(`已将 ${f.name} 加入评测对比`);
        setRecomputingBench(false);
      }
      setMyFilesOpen(null);
    } catch {
      toast.error('加载 SVG 文件失败');
      setRecomputingBench(false);
    }
  };

  const sendEntryToOptimizer = (entry: BenchmarkEntry) => {
    setOptSourceName(`${entry.label.replace(/\s+/g, '-')}.svg`);
    setOptRawSvg(entry.svgText);
    setOptServerOverride(null);
    setActiveTab('optimizer');
    toast.success(`已将「${entry.label}」导入 SVG 压缩优化工坊`);
  };

  return (
    <>
      <Header />
      <main className="min-h-screen py-10 px-4 sm:px-6 relative overflow-hidden">
        {/* 背景光晕 */}
        <div className="absolute top-0 left-1/4 w-[760px] h-[420px] bg-cyan-500/10 blur-[150px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[680px] h-[400px] bg-[#f9cf00]/10 blur-[140px] rounded-full pointer-events-none" />

        <div className="relative max-w-7xl mx-auto">
          {/* 页头 */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-medium mb-3">
                <Gauge className="w-3.5 h-3.5" />
                PSNR / SSIM / 误差热力图 · 多引擎横向 PK · 实时保真度校验压缩
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white">
                质量对比评测 &amp; <span className="text-[#f9cf00]">SVG 压缩优化</span>
              </h1>
              <p className="text-sm sm:text-base text-white/65 mt-2">
                量化评估不同矢量化引擎（VTracer / AI 滤波 / SuperSVG）的重建保真度与路径紧凑度，并对大体积 SVG 进行可视化无损/近无损瘦身。
              </p>
            </div>

            {/* 模式 Tab 切换 */}
            <div className="inline-flex rounded-2xl bg-white/5 border border-white/10 p-1.5 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('benchmark')}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'benchmark'
                    ? 'bg-[#f9cf00] text-black shadow-lg shadow-[#f9cf00]/20'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Gauge className="w-4 h-4" />
                多引擎质量对比评测
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('optimizer')}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'optimizer'
                    ? 'bg-[#f9cf00] text-black shadow-lg shadow-[#f9cf00]/20'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Zap className="w-4 h-4" />
                SVG 压缩优化工坊
              </button>
            </div>
          </div>

          {/* ==================== TAB 1: 多引擎质量对比评测 ==================== */}
          {activeTab === 'benchmark' && (
            <div className="space-y-6">
              {/* 实验配置控制栏 */}
              <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5 sm:p-6 shadow-2xl">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
                  {/* 左侧：上传参考位图 */}
                  <div className="xl:col-span-4">
                    <div
                      {...benchDropzone.getRootProps()}
                      className={`rounded-2xl border-2 border-dashed p-4 flex items-center gap-3.5 cursor-pointer transition-all ${
                        benchDropzone.isDragActive
                          ? 'border-[#f9cf00] bg-[#f9cf00]/10'
                          : 'border-white/15 bg-black/25 hover:border-[#f9cf00]/45'
                      }`}
                    >
                      <input {...benchDropzone.getInputProps()} />
                      <div className="w-12 h-12 rounded-xl bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center shrink-0 overflow-hidden">
                        {refUrl ? (
                          <img src={refUrl} alt="ref" className="w-full h-full object-cover" />
                        ) : (
                          <ImagePlus className="w-6 h-6 text-[#f9cf00]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {refFile ? refFile.name : '点击或拖拽上传参考原图'}
                        </div>
                        <div className="text-[11px] text-white/50 mt-0.5">
                          PNG / JPG / WebP · 用于一键跑多引擎横向对比
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 中间：勾选待对比引擎/档位 */}
                  <div className="xl:col-span-5">
                    <div className="text-xs text-white/55 mb-2 flex items-center justify-between">
                      <span>选择横向评测引擎方案：</span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] ${
                          supersvgOnline ? 'text-emerald-400' : 'text-white/40'
                        }`}
                      >
                        <Cpu className="w-3 h-3" />
                        SuperSVG GPU {supersvgOnline ? '在线' : '离线'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {ENGINE_CANDIDATES.map((cand) => {
                        const disabled = cand.engine === 'supersvg' && !supersvgOnline;
                        const checked = selectedEngines.includes(cand.id) && !disabled;
                        return (
                          <label
                            key={cand.id}
                            className={`flex items-start gap-2 p-2.5 rounded-xl border text-left transition-all ${
                              disabled
                                ? 'opacity-45 cursor-not-allowed bg-black/20 border-white/5'
                                : checked
                                ? 'cursor-pointer bg-[#f9cf00]/10 border-[#f9cf00]/40'
                                : 'cursor-pointer bg-black/25 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={disabled}
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedEngines((prev) => [...prev, cand.id]);
                                } else {
                                  setSelectedEngines((prev) => prev.filter((id) => id !== cand.id));
                                }
                              }}
                              className="mt-0.5 accent-[#f9cf00]"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">{cand.label}</div>
                              <div className="text-[10px] text-white/50 truncate">{cand.desc}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* 右侧：执行与快捷导入 */}
                  <div className="xl:col-span-3 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={runningBenchmark || !refFile}
                      onClick={handleRunMultiEngineBenchmark}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f9cf00] hover:bg-[#ffd91a] text-black text-sm font-bold shadow-lg shadow-[#f9cf00]/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {runningBenchmark ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          评测中...
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          运行多引擎对比实验
                        </>
                      )}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={loadBuiltInDemo}
                        className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 transition-colors"
                      >
                        内置演示样例
                      </button>
                      <button
                        type="button"
                        onClick={() => openMyFilesModal('benchmark')}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 transition-colors"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        我的文件
                      </button>
                    </div>

                    <label className="w-full text-center px-2.5 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/25 text-[11px] text-cyan-300 cursor-pointer transition-colors">
                      + 导入任意本地 .svg 加入对比
                      <input
                        type="file"
                        accept=".svg,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleAddCustomSvgToBenchmark(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                {benchProgressText && (
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2 text-xs text-[#f9cf00]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {benchProgressText}
                  </div>
                )}
              </div>

              {/* 主对比视图 + 实时量化指标卡 */}
              {activeEntry && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-8">
                    <SplitCompareViewport
                      leftUrl={activeEntry.refPreviewUrl}
                      rightUrl={activeEntry.targetPreviewUrl}
                      heatmapUrl={activeEntry.metrics.heatmapDataUrl}
                      leftLabel={refLabel}
                      rightLabel={activeEntry.label}
                      viewMode={benchViewMode}
                      onViewModeChange={setBenchViewMode}
                      heatmapGain={benchHeatmapGain}
                      onHeatmapGainChange={handleBenchGainChange}
                      loading={recomputingBench}
                    />
                  </div>

                  {/* 右侧量化指标看板 */}
                  <div className="lg:col-span-4 flex flex-col gap-4">
                    <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div>
                          <div className="text-[11px] text-cyan-300 font-medium">{activeEntry.engine}</div>
                          <h3 className="text-base font-bold text-white">{activeEntry.label}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => sendEntryToOptimizer(activeEntry)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#f9cf00]/15 hover:bg-[#f9cf00] hover:text-black border border-[#f9cf00]/40 text-xs font-semibold text-[#f9cf00] transition-all shrink-0"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          去压缩
                        </button>
                      </div>

                      {/* 四大核心论文级量化指标 */}
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="rounded-2xl bg-black/35 border border-white/5 p-3.5">
                          <div className="text-[11px] text-white/50">PSNR 峰值信噪比</div>
                          <div className="text-2xl font-mono font-bold text-[#f9cf00] mt-1">
                            {activeEntry.metrics.psnr >= 99.9 ? '∞' : `${activeEntry.metrics.psnr} dB`}
                          </div>
                          <div className="text-[10px] text-white/40 mt-0.5">
                            {activeEntry.metrics.psnr >= 35
                              ? '极高保真 (≥35dB)'
                              : activeEntry.metrics.psnr >= 26
                              ? '良好还原 (26–35dB)'
                              : '存在明显失真 (<26dB)'}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-black/35 border border-white/5 p-3.5">
                          <div className="text-[11px] text-white/50">SSIM 结构相似度</div>
                          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                            {activeEntry.metrics.ssim.toFixed(4)}
                          </div>
                          <div className="text-[10px] text-white/40 mt-0.5">
                            8×8 窗口亮度/结构保真
                          </div>
                        </div>

                        <div className="rounded-2xl bg-black/35 border border-white/5 p-3.5">
                          <div className="text-[11px] text-white/50">像素精准匹配率</div>
                          <div className="text-xl font-mono font-bold text-cyan-300 mt-1">
                            {activeEntry.metrics.matchRate.toFixed(1)}%
                          </div>
                          <div className="text-[10px] text-white/40 mt-0.5">
                            MAE {activeEntry.metrics.mae} / RMSE {activeEntry.metrics.rmse}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-black/35 border border-white/5 p-3.5">
                          <div className="text-[11px] text-white/50">矢量几何紧凑度</div>
                          <div className="text-xl font-mono font-bold text-white mt-1">
                            {activeEntry.pathCount.toLocaleString()} <span className="text-xs font-normal text-white/50">paths</span>
                          </div>
                          <div className="text-[10px] text-white/40 mt-0.5">
                            {formatBytes(activeEntry.bytes)} · {activeEntry.colorCount} 色
                          </div>
                        </div>
                      </div>

                      {/* 评测尺寸与综合评语 */}
                      <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 text-xs text-white/70 space-y-1.5 mt-auto">
                        <div className="flex justify-between">
                          <span className="text-white/45">评测统一分辨率</span>
                          <span className="font-mono text-white">
                            {activeEntry.metrics.width} × {activeEntry.metrics.height} px
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/45">DOM 总节点数</span>
                          <span className="font-mono text-white">{activeEntry.nodeCount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/45">推理耗时</span>
                          <span className="font-mono text-white">
                            {activeEntry.processTimeMs != null ? `${activeEntry.processTimeMs} ms` : '本地载入'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/45">每 KB 质量密度</span>
                          <span className="font-mono text-[#f9cf00]">
                            {(activeEntry.metrics.ssim / Math.max(0.1, activeEntry.bytes / 1024)).toFixed(3)} SSIM/KB
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 多引擎横向对比榜单表 */}
              {entries.length > 0 && (
                <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5 sm:p-6 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-white">多方案横向评测榜单</h3>
                      <p className="text-xs text-white/50 mt-0.5">
                        点击任意行可在上方画布切换分屏与误差热力图，支持一键导出论文级 Markdown / CSV 实验表格
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyMarkdownReport}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-white/85 transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        复制 Markdown 实验表
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsvReport}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs text-emerald-300 transition-colors"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        导出 CSV
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-white/50 text-xs">
                          <th className="py-2.5 px-3 font-medium">方案名称</th>
                          <th className="py-2.5 px-3 font-medium">引擎</th>
                          <th className="py-2.5 px-3 font-medium text-right">PSNR (dB) ↑</th>
                          <th className="py-2.5 px-3 font-medium text-right">SSIM ↑</th>
                          <th className="py-2.5 px-3 font-medium text-right">匹配率 ↑</th>
                          <th className="py-2.5 px-3 font-medium text-right">路径数 ↓</th>
                          <th className="py-2.5 px-3 font-medium text-right">体积 ↓</th>
                          <th className="py-2.5 px-3 font-medium text-right">耗时</th>
                          <th className="py-2.5 px-3 font-medium text-right">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entries.map((entry) => {
                          const isSelected = activeEntry?.id === entry.id;
                          return (
                            <tr
                              key={entry.id}
                              onClick={() => setActiveEntryId(entry.id)}
                              className={`border-b border-white/5 cursor-pointer transition-colors ${
                                isSelected ? 'bg-[#f9cf00]/10' : 'hover:bg-white/[0.03]'
                              }`}
                            >
                              <td className="py-3 px-3 font-semibold text-white">
                                <span className="inline-flex items-center gap-2">
                                  {isSelected && <span className="w-2 h-2 rounded-full bg-[#f9cf00]" />}
                                  {entry.label}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-white/65">{entry.engine}</td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-[#f9cf00]">
                                {entry.metrics.psnr >= 99.9 ? '∞' : entry.metrics.psnr.toFixed(2)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-emerald-400">
                                {entry.metrics.ssim.toFixed(4)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-cyan-300">
                                {entry.metrics.matchRate.toFixed(1)}%
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-white/85">
                                {entry.pathCount.toLocaleString()}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-white/85">
                                {formatBytes(entry.bytes)}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-white/60">
                                {entry.processTimeMs != null ? `${entry.processTimeMs} ms` : '—'}
                              </td>
                              <td className="py-3 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    sendEntryToOptimizer(entry);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#f9cf00] hover:text-black text-xs text-white transition-colors"
                                >
                                  导入优化
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: SVG 压缩优化工坊 ==================== */}
          {activeTab === 'optimizer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 左侧：压缩参数控制台 */}
              <div className="lg:col-span-4 space-y-5">
                {/* 导入来源栏 */}
                <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-sm font-bold text-white flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-[#f9cf00]" />
                      待优化文件
                    </span>
                    <span className="text-xs font-mono text-white/55 truncate max-w-[160px]" title={optSourceName}>
                      {optSourceName}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-center px-2.5 py-2 rounded-xl bg-[#f9cf00]/15 hover:bg-[#f9cf00]/25 border border-[#f9cf00]/35 text-xs font-medium text-[#f9cf00] cursor-pointer transition-colors">
                      上传 SVG
                      <input
                        type="file"
                        accept=".svg,image/svg+xml"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const text = await f.text();
                          if (!text.toLowerCase().includes('<svg')) {
                            toast.error('不是有效的 SVG 文件');
                            return;
                          }
                          setOptSourceName(f.name);
                          setOptRawSvg(text);
                          setOptServerOverride(null);
                          toast.success(`已载入 ${f.name}`);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => openMyFilesModal('optimizer')}
                      className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/85 transition-colors"
                    >
                      我的文件
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOptSourceName('aurora-emblem-demo.svg');
                        setOptRawSvg(DEMO_VERBOSE_SVG);
                        setOptServerOverride(null);
                      }}
                      className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/85 transition-colors"
                    >
                      示例 SVG
                    </button>
                  </div>
                </div>

                {/* 预设与精细开关 */}
                <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5 space-y-4">
                  <div>
                    <div className="text-xs font-semibold text-white/60 mb-2">一键压缩预设</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['safe', 'balanced', 'aggressive'] as const).map((presetKey) => {
                        const preset = OPTIMIZE_PRESETS[presetKey];
                        return (
                          <button
                            key={presetKey}
                            type="button"
                            onClick={() => {
                              setOptOptions({ ...preset.options });
                              setOptServerOverride(null);
                            }}
                            className="px-2.5 py-2 rounded-xl bg-black/30 hover:bg-[#f9cf00]/15 border border-white/10 hover:border-[#f9cf00]/45 text-xs font-medium text-white/85 hover:text-[#f9cf00] transition-all"
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 浮点精度滑块 */}
                  <div className="rounded-2xl bg-black/30 border border-white/5 p-3.5">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-white/80 font-medium">浮点坐标保留小数位</span>
                      <span className="font-mono text-[#f9cf00] font-bold">{optOptions.precision} 位</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={1}
                      value={optOptions.precision}
                      onChange={(e) => {
                        setOptServerOverride(null);
                        setOptOptions((prev) => ({ ...prev, precision: Number(e.target.value) }));
                      }}
                      className="w-full accent-[#f9cf00]"
                    />
                    <div className="flex justify-between text-[10px] text-white/40 mt-1">
                      <span>0 整数极限</span>
                      <span>2 推荐</span>
                      <span>4 无损高精度</span>
                    </div>
                  </div>

                  {/* 开关清单 */}
                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        key: 'removeCommentsAndMetadata' as const,
                        label: '移除 XML 注释与设计软件元数据',
                        hint: '清理 Inkscape / Illustrator 冗余标签',
                      },
                      {
                        key: 'shortenColors' as const,
                        label: '缩短颜色值（rgb → #hex → #abc）',
                        hint: '如 rgb(255,255,255) → #fff',
                      },
                      {
                        key: 'removeDefaultAttrs' as const,
                        label: '移除默认冗余属性',
                        hint: '如 opacity="1" / stroke="none"',
                      },
                      {
                        key: 'removeEmptyContainers' as const,
                        label: '递归折叠空 <g> / <defs> 容器',
                        hint: '降低 SVG DOM 树深度',
                      },
                      {
                        key: 'minifyWhitespace' as const,
                        label: '压缩多余空白与换行',
                        hint: '去除缩进与标签间空格',
                      },
                    ].map((item) => (
                      <label
                        key={item.key}
                        className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-black/20 border border-white/5 hover:border-white/15 cursor-pointer"
                      >
                        <div>
                          <div className="text-white/90 font-medium">{item.label}</div>
                          <div className="text-[10px] text-white/45 mt-0.5">{item.hint}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={optOptions[item.key]}
                          onChange={(e) => {
                            setOptServerOverride(null);
                            setOptOptions((prev) => ({ ...prev, [item.key]: e.target.checked }));
                          }}
                          className="mt-0.5 w-4 h-4 accent-[#f9cf00]"
                        />
                      </label>
                    ))}

                    {/* 碎块路径裁剪开关 */}
                    <div className="p-2.5 rounded-xl bg-amber-500/5 border border-amber-400/20 space-y-2">
                      <label className="flex items-start justify-between gap-3 cursor-pointer">
                        <div>
                          <div className="text-amber-200 font-medium">治理微碎噪点 &lt;path&gt;（有损瘦身）</div>
                          <div className="text-[10px] text-white/50 mt-0.5">
                            过滤 VTracer 产生的极短孤立噪点碎块
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={optOptions.pruneTinyPaths}
                          onChange={(e) => {
                            setOptServerOverride(null);
                            setOptOptions((prev) => ({ ...prev, pruneTinyPaths: e.target.checked }));
                          }}
                          className="mt-0.5 w-4 h-4 accent-[#f9cf00]"
                        />
                      </label>
                      {optOptions.pruneTinyPaths && (
                        <div className="pt-1">
                          <div className="flex justify-between text-[11px] text-white/60 mb-1">
                            <span>最小路径 d 字符串阈值</span>
                            <span className="font-mono text-[#f9cf00]">{optOptions.tinyPathMinLen} chars</span>
                          </div>
                          <input
                            type="range"
                            min={8}
                            max={40}
                            step={2}
                            value={optOptions.tinyPathMinLen}
                            onChange={(e) => {
                              setOptServerOverride(null);
                              setOptOptions((prev) => ({ ...prev, tinyPathMinLen: Number(e.target.value) }));
                            }}
                            className="w-full accent-[#f9cf00]"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 服务端深度清洗优化按钮 */}
                  <button
                    type="button"
                    disabled={optServerLoading}
                    onClick={handleServerDeepOptimize}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-300 text-xs font-semibold transition-all disabled:opacity-50"
                  >
                    {optServerLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Server className="w-4 h-4" />
                    )}
                    调用后端 SvgSanitizer 深度安全清洗优化
                  </button>
                </div>

                {/* 应用的优化规则日志 */}
                <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-5">
                  <div className="text-xs font-semibold text-white/70 mb-2.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#f9cf00]" />
                    本次生效优化规则 ({effectiveRules.length})
                  </div>
                  <ul className="space-y-1.5">
                    {effectiveRules.map((rule, i) => (
                      <li key={i} className="text-[11px] text-white/65 flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* 右侧：瘦身统计 + 视觉无损校验分屏 + 源码对比 */}
              <div className="lg:col-span-8 space-y-5">
                {/* 顶部瘦身与保真度 KPI */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  <div className="rounded-2xl backdrop-blur-xl bg-white/[0.04] border border-white/10 p-4">
                    <div className="text-[11px] text-white/50">体积瘦身率</div>
                    <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                      -{Math.max(0, effectiveOptStats.reductionPercent).toFixed(1)}%
                    </div>
                    <div className="text-[10px] text-white/45 mt-0.5">
                      节省 {formatBytes(Math.max(0, effectiveOptStats.savedBytes))}
                    </div>
                  </div>

                  <div className="rounded-2xl backdrop-blur-xl bg-white/[0.04] border border-white/10 p-4">
                    <div className="text-[11px] text-white/50">体积变化</div>
                    <div className="text-base font-mono font-bold text-white mt-1.5">
                      {formatBytes(effectiveOptStats.original.bytes)} →{' '}
                      <span className="text-[#f9cf00]">{formatBytes(effectiveOptStats.optimized.bytes)}</span>
                    </div>
                    <div className="text-[10px] text-white/45 mt-0.5">
                      节点 {effectiveOptStats.original.nodeCount} → {effectiveOptStats.optimized.nodeCount}
                    </div>
                  </div>

                  <div className="rounded-2xl backdrop-blur-xl bg-white/[0.04] border border-white/10 p-4">
                    <div className="text-[11px] text-white/50">视觉保真度 (PSNR)</div>
                    <div className="text-2xl font-mono font-bold text-[#f9cf00] mt-1">
                      {optQuality ? (optQuality.psnr >= 99.9 ? '∞ 无损' : `${optQuality.psnr} dB`) : '计算中'}
                    </div>
                    <div className="text-[10px] text-white/45 mt-0.5">
                      SSIM {optQuality ? optQuality.ssim.toFixed(4) : '—'}
                    </div>
                  </div>

                  <div className="rounded-2xl backdrop-blur-xl bg-white/[0.04] border border-white/10 p-4">
                    <div className="text-[11px] text-white/50">路径数变化</div>
                    <div className="text-xl font-mono font-bold text-cyan-300 mt-1">
                      {effectiveOptStats.original.pathCount} → {effectiveOptStats.optimized.pathCount}
                    </div>
                    <div className="text-[10px] text-white/45 mt-0.5">
                      颜色 {effectiveOptStats.optimized.colorCount} 种
                    </div>
                  </div>
                </div>

                {/* 压缩前后视觉分屏校验画布 */}
                {optQuality && (
                  <SplitCompareViewport
                    leftUrl={optQuality.refPreviewUrl}
                    rightUrl={optQuality.targetPreviewUrl}
                    heatmapUrl={optQuality.heatmapDataUrl}
                    leftLabel={`压缩前 (${formatBytes(effectiveOptStats.original.bytes)})`}
                    rightLabel={`优化后 (${formatBytes(effectiveOptStats.optimized.bytes)})`}
                    viewMode={optViewMode}
                    onViewModeChange={setOptViewMode}
                    heatmapGain={optHeatmapGain}
                    onHeatmapGainChange={setOptHeatmapGain}
                    loading={optEvaluating}
                  />
                )}

                {/* 导出与生态联动工具条 */}
                <div className="rounded-2xl backdrop-blur-xl bg-white/[0.04] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadOptimizedSvg}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f9cf00] hover:bg-[#ffd91a] text-black text-xs sm:text-sm font-bold transition-all"
                    >
                      <Download className="w-4 h-4" />
                      下载优化后 SVG
                    </button>
                    <button
                      type="button"
                      disabled={savingOpt}
                      onClick={handleSaveOptimizedToCloud}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-xs sm:text-sm font-medium transition-all disabled:opacity-50"
                    >
                      {savingOpt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      保存到「我的文件」
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyOptimizedCode}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs sm:text-sm text-white/85 transition-colors"
                    >
                      {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      复制源码
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCodeDiff((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                        showCodeDiff
                          ? 'bg-white/15 border-white/25 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      {showCodeDiff ? '隐藏源码对比' : '查看源码对比'}
                    </button>
                    <Link
                      href="/tools/batch-convert"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/75 hover:text-white transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      批量转 SVG
                    </Link>
                  </div>
                </div>

                {/* 可折叠源码对比面板 */}
                {showCodeDiff && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-[#0d0f14] border border-white/10 p-3.5">
                      <div className="flex justify-between text-[11px] text-white/55 mb-2">
                        <span>原始 SVG 源码（支持直接粘贴编辑）</span>
                        <span className="font-mono">{formatBytes(effectiveOptStats.original.bytes)}</span>
                      </div>
                      <textarea
                        value={optRawSvg}
                        onChange={(e) => {
                          setOptServerOverride(null);
                          setOptRawSvg(e.target.value);
                        }}
                        spellCheck={false}
                        className="w-full h-56 bg-black/40 border border-white/10 rounded-xl p-3 text-[11px] font-mono text-white/80 focus:outline-none focus:border-[#f9cf00]/50 resize-none"
                      />
                    </div>
                    <div className="rounded-2xl bg-[#0d0f14] border border-emerald-400/20 p-3.5">
                      <div className="flex justify-between text-[11px] text-emerald-300/80 mb-2">
                        <span>压缩优化后 SVG 源码</span>
                        <span className="font-mono">{formatBytes(effectiveOptStats.optimized.bytes)}</span>
                      </div>
                      <textarea
                        readOnly
                        value={effectiveOptimizedSvg}
                        spellCheck={false}
                        className="w-full h-56 bg-black/40 border border-white/10 rounded-xl p-3 text-[11px] font-mono text-emerald-200/90 focus:outline-none resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* 快捷跳转卡片 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Link
                    href="/tools/svg-editor"
                    className="p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 flex items-center justify-between transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <PenTool className="w-5 h-5 text-[#f9cf00]" />
                      <div>
                        <div className="text-sm font-semibold text-white">前往 SVG 编辑器</div>
                        <div className="text-[11px] text-white/50">精修贝塞尔节点、图层配色与滤镜</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-white/50" />
                  </Link>
                  <Link
                    href="/tools/svg-animator"
                    className="p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 flex items-center justify-between transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <Film className="w-5 h-5 text-emerald-400" />
                      <div>
                        <div className="text-sm font-semibold text-white">前往 SVG 动效工坊</div>
                        <div className="text-[11px] text-white/50">为轻量化 SVG 添加描边/脉冲动画</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-white/50" />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* 我的文件选择弹窗 */}
      {myFilesOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setMyFilesOpen(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[80vh] rounded-3xl bg-[#13151c] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                从「我的文件」选择 SVG ({myFilesOpen === 'benchmark' ? '加入对比评测' : '导入压缩优化'})
              </h3>
              <button
                type="button"
                onClick={() => setMyFilesOpen(null)}
                className="text-white/50 hover:text-white text-sm"
              >
                关闭
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              {loadingMyFiles ? (
                <div className="py-16 flex items-center justify-center text-white/60 text-sm gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在加载文件...
                </div>
              ) : myFiles.length === 0 ? (
                <div className="py-16 text-center text-white/50 text-sm">
                  暂无可用的 SVG 文件，请先转换或保存作品。
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {myFiles.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleSelectMyFile(f)}
                      className="text-left rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-[#f9cf00]/45 overflow-hidden transition-all"
                    >
                      <div className="h-28 bg-[#0b0d12] flex items-center justify-center p-2">
                        <img
                          src={assetUrl(f.thumbnailUrl || f.svgUrl || f.originalUrl)}
                          alt={f.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="text-xs font-medium text-white truncate">{f.name}</div>
                        <div className="text-[10px] text-white/45 mt-0.5">{formatBytes(f.size)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function SvgBenchmarkPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <div className="min-h-screen flex items-center justify-center text-white/60 text-sm">
            正在加载质量对比与压缩优化工作台...
          </div>
        </>
      }
    >
      <SvgBenchmarkInner />
    </Suspense>
  );
}
