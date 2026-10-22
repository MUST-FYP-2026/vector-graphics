'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Image as ImageIcon, Layers, Clock, Loader2, Ruler, Palette } from 'lucide-react';
import type { ConvertEngine } from '@/lib/api/conversion';
import { readImageInfo, type ImageInfo } from '@/lib/utils/image-info';
import { quickSvgStats } from '@/lib/utils/svg-stats';

const LANG: 'zh' | 'en' = 'zh';

const LABELS = {
  zh: {
    file: '文件', name: '名称', size: '大小', format: '格式',
    image: '图像', dimensions: '尺寸', ratio: '比例', colors: '颜色数',
    currentMode: '当前档位', currentModel: '当前模型',
    engine: '引擎', mode: '档位', estimate: '预计',
    input: '输入', output: '输出', process: '处理',
    pathCount: '路径数', nodeCount: '节点数',
    parsing: '解析中', uploadHint: '上传图片后显示参数',
    svgStructure: 'SVG 结构', scale: '倍率',
  },
  en: {
    file: 'File', name: 'Name', size: 'Size', format: 'Format',
    image: 'Image', dimensions: 'Dimensions', ratio: 'Ratio', colors: 'Colors',
    currentMode: 'Current mode', currentModel: 'Current model',
    engine: 'Engine', mode: 'Mode', estimate: 'Estimate',
    input: 'Input', output: 'Output', process: 'Process',
    pathCount: 'Paths', nodeCount: 'Nodes',
    parsing: 'Parsing', uploadHint: 'Upload an image to see parameters',
    svgStructure: 'SVG structure', scale: 'Scale',
  },
} as const;

const t = LABELS[LANG];

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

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
      <span className="flex items-center gap-1.5 text-white/70 shrink-0">
        {icon}
        {label}
      </span>
      <span className="text-white font-medium text-right truncate max-w-[160px]">{value}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="text-[11px] uppercase tracking-wider text-white/40 font-semibold mb-1 mt-4 first:mt-0">
      {children}
    </h4>
  );
}

function PanelShell({ children }: { children: React.ReactNode }) {
  return <div className="glass-card rounded-2xl p-4">{children}</div>;
}

interface ImageInfoPanelProps {
  file: File | null;
  variant?: 'convert' | 'upscale';
  engine?: ConvertEngine;
  modeLabel: string;
  estimate: string;
  params?: Record<string, unknown> | null;
}

export function ImageInfoPanel({
  file, variant = 'convert', engine, modeLabel, estimate, params,
}: ImageInfoPanelProps) {
  const [info, setInfo] = useState<ImageInfo | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!file) { setInfo(null); return; }
    setLoading(true);
    let cancelled = false;
    readImageInfo(file)
      .then((r) => { if (!cancelled) setInfo(r); })
      .catch(() => { if (!cancelled) setInfo(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [file]);

  if (!file) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.file}</SectionTitle>
      <InfoRow label={t.name} value={file.name} icon={<FileText className="w-3 h-3" />} />
      <InfoRow label={t.size} value={formatBytes(file.size)} />
      {loading && <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />}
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
        <>
          {params && typeof params.path_num === 'number' && (
            <InfoRow label={t.pathCount} value={String(params.path_num)} />
          )}
        </>
      )}
      <div className="mt-4 pt-3 border-t border-white/10">
        <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
      </div>
    </PanelShell>
  );
}

type StatsResult = (import('@/types/api').ConvertResponse | import('@/types/api').UpscaleResponse) & {
  fileSize?: number;
  processTimeMs?: number;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
};

interface ResultStatsProps {
  result: StatsResult | null;
  variant?: 'svg' | 'bitmap';
  file?: File | null;
  engine?: ConvertEngine;
  modeLabel: string;
  inputInfo?: ImageInfo | null;
}

export function ResultStats({
  result, variant = 'svg', file, engine, modeLabel, inputInfo
}: ResultStatsProps) {
  const [fetchedInfo, setFetchedInfo] = useState<ImageInfo | null>(null);

  useEffect(() => {
    if (!inputInfo && file) {
      readImageInfo(file).then(setFetchedInfo).catch(() => {});
    }
  }, [file, inputInfo]);

  const effectiveInfo = inputInfo || fetchedInfo;
  const inputSize = effectiveInfo?.fileSize ?? file?.size ?? 0;
  const outW = result?.width ?? null;
  const outH = result?.height ?? null;
  const outSize = result?.fileSize || null;

  if (!result) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={effectiveInfo ? `${effectiveInfo.width} × ${effectiveInfo.height}` : '—'} />
      <InfoRow label="比例" value={effectiveInfo ? `${(effectiveInfo.width / effectiveInfo.height).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={file?.name.split('.').pop()?.toUpperCase() || '—'} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.dimensions} value={outW && outH ? `${outW} × ${outH}` : '—'} />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
      
      {variant === 'svg' && result.pathCount !== undefined && result.pathCount > 0 && (
        <>
          <InfoRow label={t.colors} value={`${result.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(result.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(result.nodeCount)} />
          <InfoRow label="平均节点" value={`${(result.nodeCount! / Math.max(1, result.pathCount!)).toFixed(1)}`} />
        </>
      )}

      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {result.processTimeMs !== undefined && (
        <InfoRow label="引擎耗时" value={`${(result.processTimeMs / 1000).toFixed(1)} 秒`} />
      )}

      {inputSize > 0 && outSize && outSize > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="text-xs text-white/70 mb-1 flex justify-between">
            <span>体积变化</span>
            <span className={`font-bold ${outSize < inputSize ? 'text-emerald-400' : 'text-amber-400'}`}>
              {outSize < inputSize ? '↓' : '↑'}{Math.round(Math.abs(1 - outSize / inputSize) * 100)}%
            </span>
          </div>
          <div className="text-[11px] text-white/50 text-right">
            {formatBytes(inputSize)} → <span className="text-white font-medium">{formatBytes(outSize)}</span>
          </div>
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
  source: SvgSourceLike | null;
  fileSize: number;
  scaleLabel: string;
  estimate: string;
}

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
  outW: number | null;
  outH: number | null;
  pngUrl: string | null;
  source: SvgSourceLike | null;
  inputSize: number;
  scaleLabel: string;
}

export function SvgResultStats({ outW, outH, pngUrl, source, inputSize, scaleLabel }: SvgResultStatsProps) {
  const [pngSize, setPngSize] = useState<number | null>(null);

  const stats = useMemo(() => {
    if (!source) return null;
    return quickSvgStats(source.content);
  }, [source]);

  useEffect(() => {
    if (!pngUrl) { setPngSize(null); return; }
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
