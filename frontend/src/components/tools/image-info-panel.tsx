'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Image as ImageIcon, Layers, Clock, Loader2, Ruler, Palette } from 'lucide-react';
import type { ConvertEngine } from '@/lib/api/conversion';
import { readImageInfo, type ImageInfo } from '@/lib/utils/image-info';
import { quickSvgStats } from '@/lib/utils/svg-stats';

/**
 * 当前语言。接入 i18n 时把这个常量换成 state / context 即可，
 * 所有文案都走 LABELS[LANG]，布局代码不需要改。
 */
const LANG: 'zh' | 'en' = 'zh';

const LABELS = {
  zh: {
    file: '文件', name: '名称', size: '大小', format: '格式',
    image: '图像', dimensions: '尺寸', ratio: '比例', colors: '颜色数',
    currentMode: '当前档位', currentModel: '当前模型',
    engine: '引擎', mode: '档位', estimate: '预计',
    input: '输入', output: '输出', process: '处理',
    pathCount: '路径数', nodeCount: '节点数',
    svgStructure: 'SVG 结构', scale: '倍率',
    parsing: '解析中', uploadHint: '上传图片后显示参数',
  },
  en: {
    file: 'File', name: 'Name', size: 'Size', format: 'Format',
    image: 'Image', dimensions: 'Dimensions', ratio: 'Ratio', colors: 'Colors',
    currentMode: 'Current mode', currentModel: 'Current model',
    engine: 'Engine', mode: 'Mode', estimate: 'Estimate',
    input: 'Input', output: 'Output', process: 'Process',
    pathCount: 'Paths', nodeCount: 'Nodes',
    svgStructure: 'SVG structure', scale: 'Scale',
    parsing: 'Parsing', uploadHint: 'Upload an image to see parameters',
  },
} as const;

const t = LABELS[LANG];

/** VTracer / SuperSVG 参数名 → 中英文标签 */
const PARAM_LABELS: Record<string, { zh: string; en: string }> = {
  color_precision: { zh: '颜色精度', en: 'Color precision' },
  layer_difference: { zh: '图层差异', en: 'Layer difference' },
  length_threshold: { zh: '长度阈值', en: 'Length threshold' },
  filter_speckle: { zh: '噪点过滤', en: 'Filter speckle' },
  max_iterations: { zh: '最大迭代', en: 'Max iterations' },
  splice_threshold: { zh: '拼接阈值', en: 'Splice threshold' },
  path_num: { zh: '路径数', en: 'Path count' },
};

function paramLabel(k: string): string {
  return PARAM_LABELS[k]?.[LANG] ?? k;
}

/** 格式化字节数为可读字符串 */
function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

/**
 * 用 HEAD 请求读文件大小（Content-Length）。
 * 后端 Static 资源带 Content-Length；跨域或失败时返回 null。
 */
async function getFileSize(url: string): Promise<number | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, { method: 'HEAD', signal: controller.signal });
    const len = res.headers.get('content-length');
    if (len) return parseInt(len, 10);
  } catch {}
  finally {
    clearTimeout(timeoutId);
  }

  // Fallback: GET 请求读 blob 大小（加超时防止大图卡死）
  const controller2 = new AbortController();
  const timeoutId2 = setTimeout(() => controller2.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller2.signal });
    const blob = await res.blob();
    return blob.size;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId2);
  }
}

/** 面板里的一行：左侧标签 + 右侧值 */
function InfoRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-xs">
      <span className="flex items-center gap-1.5 text-white/40 shrink-0">
        {icon}
        {label}
      </span>
      <span className="text-white/80 text-right truncate max-w-[160px]">{value}</span>
    </div>
  );
}

/** 分区标题 */
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="text-[11px] uppercase tracking-wider text-white/30 font-semibold mb-1 mt-4 first:mt-0">
      {children}
    </h4>
  );
}

/** 面板骨架（sticky 定位，滚动时跟随） */
function PanelShell({ children }: { children: React.ReactNode }) {
  return <div className="glass-card rounded-2xl p-4 md:sticky md:top-20">{children}</div>;
}

interface ImageInfoPanelProps {
  /** 当前上传的文件；null 时组件直接返回 null（不占位） */
  file: File | null;
  /**
   * 面板模式：
   * - convert：图片转 SVG，显示"引擎 / 档位 / 预计 / 参数"
   * - upscale：AI 超分，显示"模型 / 预计"，不显示引擎
   */
  variant?: 'convert' | 'upscale';
  /** 当前引擎（仅 convert 用） */
  engine?: ConvertEngine;
  /** 当前档位 / 模型显示名 */
  modeLabel: string;
  /** 当前档位预计耗时 */
  estimate: string;
  /** 当前档位的参数键值对；null 表示不展示 */
  params?: Record<string, unknown> | null;
}

/**
 * 上传区右侧的参数面板。
 * 未上传文件时返回 null，不渲染任何 DOM（避免空占位撑高布局）。
 */
export function ImageInfoPanel({
  file,
  variant = 'convert',
  engine,
  modeLabel,
  estimate,
  params,
}: ImageInfoPanelProps) {
  const [info, setInfo] = useState<ImageInfo | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!file) {
      setInfo(null);
      return;
    }
    setLoading(true);
    let cancelled = false;
    readImageInfo(file)
      .then((r) => { if (!cancelled) setInfo(r); })
      .catch(() => { if (!cancelled) setInfo(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [file]);

  // 未上传 → 不渲染
  if (!file) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.file}</SectionTitle>
      <InfoRow label={t.name} value={file.name} icon={<FileText className="w-3 h-3" />} />
      <InfoRow label={t.size} value={formatBytes(file.size)} />
      {loading && (
        <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />
      )}
      {info && <InfoRow label={t.format} value={info.format} />}

      {info && (
        <>
          <SectionTitle>{t.image}</SectionTitle>
          <InfoRow label={t.dimensions} value={`${info.width} × ${info.height}`} icon={<Ruler className="w-3 h-3" />} />
          <InfoRow label={t.ratio} value={info.aspectRatio} />
          <InfoRow label={t.colors} value={`${info.colorCount} 色`} icon={<Palette className="w-3 h-3" />} />
        </>
      )}

            <SectionTitle>{variant === 'upscale' ? '处理设置' : t.currentMode}</SectionTitle>
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}
      {variant === 'upscale' ? (
        <>
          <InfoRow label="模型" value={modeLabel} />
          {info && params?.model && <InfoRow label="架构" value={String(params.model).replace('RealESRGAN_', '')} />}
          {info && params?.scale && (
             <InfoRow label="预计输出" value={`${Math.round(info.width * parseInt(String(params.scale)))} × ${Math.round(info.height * parseInt(String(params.scale)))}`} />
          )}
          {params?.scale && <InfoRow label="倍率" value={String(params.scale)} />}
        </>
      ) : (
        <InfoRow label={t.mode} value={modeLabel} />
      )}
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
      {params && Object.keys(params).length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/5">
          {Object.entries(params).map(([k, v]) => (
            <InfoRow key={k} label={paramLabel(k)} value={String(v)} />
          ))}
        </div>
      )}
    </PanelShell>
  );
}

type StatsResult = import('@/types/api').ConvertResponse | import('@/types/api').UpscaleResponse;

interface ResultStatsProps {
  /** 转换结果对象；null 时不渲染 */
  result: StatsResult | null;
  /**
   * 结果类型：
   * - svg：图片转 SVG，统计路径/节点/颜色，走 fetch + 解析
   * - bitmap：超分 / SVG→PNG，只统计尺寸与文件大小，走 HEAD 请求
   */
  variant?: 'svg' | 'bitmap';
  /** 原始上传文件（兜底大小） */
  file?: File | null;
  /** 当前引擎（仅 svg 用） */
  engine?: ConvertEngine;
  /** 档位 / 模型显示名 */
  modeLabel: string;
  /** 输入图像信息（可选，由 page 层传入避免重复解析） */
  inputInfo?: ImageInfo | null;
}

interface SvgStatsLocal {
  width: number | null;
  height: number | null;
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  fileSize: number;
}

/**
 * 转换结果右侧的参数面板。
 * - variant=svg：输入 / 输出（SVG 统计）/ 处理，异步解析 SVG 文本
 * - variant=bitmap：输入 / 输出（尺寸 + HEAD 拿大小）/ 处理，不发 SVG 解析
 */
export function ResultStats({
  result,
  variant = 'svg',
  file,
  engine,
  modeLabel,
  inputInfo,
}: ResultStatsProps) {
  const [svgStats, setSvgStats] = useState<SvgStatsLocal | null>(null);
  const [bitmapSize, setBitmapSize] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // 结果 URL：SVG 用 svgUrl，位图用 resultUrl
  const outputUrl = result
    ? ('svgUrl' in result ? result.svgUrl : result.resultUrl)
    : null;

  // SVG 分支：fetch 文本 + 解析
  useEffect(() => {
    if (variant !== 'svg' || !outputUrl) {
      setSvgStats(null);
      return;
    }
    setLoading(true);
    let cancelled = false;
    (async () => {
      try {
        const [statsMod, clientMod] = await Promise.all([
          import('@/lib/utils/svg-stats'),
          import('@/lib/api/client'),
        ]);
        const url = clientMod.assetUrl(outputUrl);
        if (!url) throw new Error('URL 无效');
        const stats = await statsMod.readSvgStats(url);
        if (!cancelled) setSvgStats(stats as SvgStatsLocal);
      } catch {
        if (!cancelled) setSvgStats(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [variant, outputUrl]);

  // 位图分支：HEAD 拿 Content-Length
  useEffect(() => {
    if (variant !== 'bitmap' || !outputUrl) {
      setBitmapSize(null);
      return;
    }
    setLoading(true);
    let cancelled = false;
    (async () => {
      const clientMod = await import('@/lib/api/client');
      const url = clientMod.assetUrl(outputUrl);
      const size = url ? await getFileSize(url) : null;
      if (!cancelled) {
        setBitmapSize(size);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [variant, outputUrl]);

  if (!result) return null;

  const [fetchedInfo, setFetchedInfo] = useState<ImageInfo | null>(null);

  useEffect(() => {
    if (!inputInfo && file) {
      readImageInfo(file).then(setFetchedInfo).catch(() => {});
    }
  }, [file, inputInfo]);

  const effectiveInfo = inputInfo || fetchedInfo;
  const inputSize = effectiveInfo?.fileSize ?? file?.size ?? 0;
  const outW = result.width ?? null;
  const outH = result.height ?? null;
  const outSize =
    variant === 'svg' ? (svgStats?.fileSize ?? null) : bitmapSize;

  return (
    <PanelShell>
      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={effectiveInfo ? `${effectiveInfo.width} × ${effectiveInfo.height}` : '—'} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />

      <SectionTitle>{t.output}</SectionTitle>
      {loading && (
        <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />
      )}
      <InfoRow
        label={t.dimensions}
        value={outW && outH ? `${outW} × ${outH}` : '—'}
      />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      {variant === 'svg' && svgStats && (
        <>
          <InfoRow label={t.pathCount} value={String(svgStats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(svgStats.nodeCount)} />
          <InfoRow label={t.colors} value={`${svgStats.colorCount} 色`} />
        </>
      )}

      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {variant === 'bitmap' && effectiveInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / effectiveInfo.width).toFixed(1)}x`} />
      )}
      {variant === 'bitmap' && inputInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / inputInfo.width).toFixed(1)}x`} />
      )}

      {inputSize > 0 && outSize && outSize > 0 && (
        <div className="mt-3 pt-3 border-t border-white/5 text-[11px] text-white/40 text-center">
          {formatBytes(inputSize)} → {formatBytes(outSize)}{' '}
          ({outSize < inputSize ? '↓' : '↑'}
          {Math.round(Math.abs(1 - outSize / inputSize) * 100)}%)
        </div>
      )}
    </PanelShell>
  );
}

interface SvgSourceLike {
  name: string;
  content: string;
  width: number;
  height: number;
}

interface SvgInfoPanelProps {
  /** 当前 SVG 源；null 时返回 null（不占位） */
  source: SvgSourceLike | null;
  /** 文件字节数（外部算好的） */
  fileSize: number;
  /** 当前倍率显示名（如 "2x"） */
  scaleLabel: string;
  /** 当前倍率预计耗时 */
  estimate: string;
}

/**
 * SVG→PNG 阶段 1（上传后）的参数面板。
 * 输入是 SVG，不读 canvas 颜色，改用 quickSvgStats 正则统计。
 */
export function SvgInfoPanel({ source, fileSize, scaleLabel, estimate }: SvgInfoPanelProps) {
  const stats = useMemo(() => {
    if (!source) return null;
    return quickSvgStats(source.content);
  }, [source]);

  if (!source) return null;

  const aspect = source.width && source.height
    ? (source.width / source.height).toFixed(2) + ' : 1'
    : '—';

  return (
    <PanelShell>
      <SectionTitle>{t.file}</SectionTitle>
      <InfoRow label={t.name} value={source.name} icon={<FileText className="w-3 h-3" />} />
      <InfoRow label={t.size} value={fileSize > 0 ? formatBytes(fileSize) : '—'} />
      <InfoRow label={t.format} value="SVG" />

      <SectionTitle>{t.image}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} icon={<Ruler className="w-3 h-3" />} />
      <InfoRow label={t.ratio} value={aspect} />

      {stats && (
        <>
          <SectionTitle>{t.svgStructure}</SectionTitle>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} icon={<Palette className="w-3 h-3" />} />
        </>
      )}

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.scale} value={scaleLabel} icon={<Layers className="w-3 h-3" />} />
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
    </PanelShell>
  );
}

interface SvgResultStatsProps {
  /** 输出 PNG 的宽高；null 表示未生成 */
  outW: number | null;
  outH: number | null;
  /** 输出 PNG 的 blob URL；用于取大小 */
  pngUrl: string | null;
  /** 输入 SVG 源 */
  source: SvgSourceLike | null;
  /** 输入 SVG 文件字节数 */
  inputSize: number;
  /** 倍率显示名 */
  scaleLabel: string;
}

/**
 * SVG→PNG 阶段 3（结果）的参数面板。
 * 输出大小通过 fetch(blobUrl).blob().size 拿（本地 blob 瞬间返回）。
 */
export function SvgResultStats({ outW, outH, pngUrl, source, inputSize, scaleLabel }: SvgResultStatsProps) {
  const [pngSize, setPngSize] = useState<number | null>(null);

  const stats = useMemo(() => {
    if (!source) return null;
    return quickSvgStats(source.content);
  }, [source]);

  useEffect(() => {
    if (!pngUrl) {
      setPngSize(null);
      return;
    }
    let cancelled = false;
    fetch(pngUrl)
      .then((r) => r.blob())
      .then((b) => { if (!cancelled) setPngSize(b.size); })
      .catch(() => { if (!cancelled) setPngSize(null); });
    return () => { cancelled = true; };
  }, [pngUrl]);

  if (!source) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />
      {stats && (
        <>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} />
        </>
      )}

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.dimensions} value={outW && outH ? `${outW} × ${outH}` : '—'} />
      <InfoRow label={t.size} value={pngSize ? formatBytes(pngSize) : '—'} />

      <SectionTitle>{t.process}</SectionTitle>
      <InfoRow label={t.scale} value={scaleLabel} />

      {inputSize > 0 && pngSize && pngSize > 0 && (
        <div className="mt-3 pt-3 border-t border-white/5 text-[11px] text-white/40 text-center">
          {formatBytes(inputSize)} → {formatBytes(pngSize)}{' '}
          ({pngSize < inputSize ? '↓' : '↑'}
          {Math.round(Math.abs(1 - pngSize / inputSize) * 100)}%)
        </div>
      )}
    </PanelShell>
  );
}