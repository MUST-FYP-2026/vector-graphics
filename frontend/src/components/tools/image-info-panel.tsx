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
      <span className="flex items-center gap-1.5 text-white shrink-0">
        {icon}
        {label}
      </span>
      <span className="text-white font-medium text-right truncate max-w-[160px]">{value}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="text-[11px] uppercase tracking-wider text-white/80 font-semibold mb-1 mt-4 first:mt-0">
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
  customParams?: Record<string, number>;
  onParamChange?: (key: string, val: number) => void;
  onResetParams?: () => void;
  mode?: string;
  modes?: Record<string, { label: string }>;
  onModeChange?: (mode: string) => void;
  usePreprocess?: boolean;
  onTogglePreprocess?: (val: boolean) => void;
  onCrop?: () => void;
}

export function ImageInfoPanel({
  file, variant = 'convert', engine, modeLabel, estimate, params,
  customParams, onParamChange, onResetParams, mode, modes, onModeChange,
  usePreprocess, onTogglePreprocess, onCrop
}: ImageInfoPanelProps) {
  const [info, setInfo] = useState<ImageInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [advOpen, setAdvOpen] = useState(true);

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
          {onTogglePreprocess && (
            <div className="flex items-center justify-between py-2 border-t border-white/5 mt-1">
              <span className="text-xs text-white/80 flex flex-col gap-0.5">
                <span>引导滤波 + 颜色量化</span>
                <span className="text-[10px] text-white/40">保边平滑，减少碎片化路径</span>
              </span>
              <button
                onClick={() => onTogglePreprocess(!usePreprocess)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                  usePreprocess ? 'bg-[#f9cf00]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    usePreprocess ? 'translate-x-2' : '-translate-x-2'
                  }`}
                />
              </button>
            </div>
          )}

          {modes && mode && onModeChange && (
            <div className="flex flex-wrap gap-1.5 mb-2 mt-2">
              {Object.entries(modes).map(([k, m]) => (
                <button
                  key={k}
                  onClick={() => onModeChange(k)}
                  className={`flex-1 py-1.5 rounded-md text-[11px] font-medium transition-colors border ${
                    mode === k
                      ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {customParams && onParamChange && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <button 
                onClick={() => setAdvOpen(!advOpen)}
                className="flex items-center justify-between w-full text-xs font-medium text-white/80 hover:text-white transition-colors mb-2"
              >
                <span className="flex items-center gap-1.5">高级参数</span>
                <span className="text-[10px] text-white/50">{advOpen ? '收起' : '展开'}</span>
              </button>
              
              {advOpen && (
                <div className="space-y-4 pt-2">
                  {[
                    { key: 'color_precision', label: '颜色精度', min: 1, max: 8, step: 1, defaultValue: 6, desc: '保留图片颜色的数量。', up: '渐变更细腻，文件更大', down: '色块更分明，文件更小' },
                    { key: 'layer_difference', label: '图层差异', min: 1, max: 16, step: 1, defaultValue: 16, desc: '相近颜色的合并阈值。', up: '合并更多相近色，减少碎块', down: '保留细微颜色变化' },
                    { key: 'filter_speckle', label: '噪点过滤', min: 0, max: 20, step: 1, defaultValue: 4, desc: '丢弃极小的色块和噪点。', up: '强力去锯齿，边缘更平滑', down: '保留极细微的细节' },
                    { key: 'corner_threshold', label: '拐角平滑度', min: 40, max: 120, step: 1, defaultValue: 60, desc: '控制拐角被识别为曲线的角度。', up: '曲线更圆润，减少尖锐硬角', down: '保留更多锐利的尖角' },
                    { key: 'length_threshold', label: '曲线拉伸度', min: 0.5, max: 10, step: 0.5, defaultValue: 4.0, desc: '控制线段被拟合为长曲线的长度。', up: '线条更连贯，减少断裂', down: '更贴合原图的一笔一划' },
                    { key: 'splice_threshold', label: '拼接容差', min: 10, max: 90, step: 1, defaultValue: 45, desc: '合并相邻线段的阈值。', up: '合并更多零碎线段', down: '保留独立的线段' },
                  ].map(item => (
                    <div key={item.key} className="group relative">
                      {/* 悬浮提示卡片 */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-[#1a1b20] border border-white/10 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 pointer-events-none">
                        <p className="text-white/80 text-xs leading-relaxed mb-2">{item.desc}</p>
                        <div className="text-[10px] space-y-1 border-t border-white/10 pt-2">
                          <p className="text-emerald-400">↑ 调大：{item.up}</p>
                          <p className="text-blue-400">↓ 调小：{item.down}</p>
                        </div>
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-[6px] border-transparent border-t-[#1a1b20]" />
                      </div>

                      <div className="flex justify-between text-[11px] mb-2 cursor-help">
                        <span className="text-white/70 border-b border-dashed border-white/30 pb-[1px]">{item.label}</span>
                        <span className="text-[#f9cf00] font-medium">{customParams[item.key] ?? item.defaultValue}</span>
                      </div>
                      <div className="relative flex items-center w-full h-4">
                        <input
                          type="range"
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          value={customParams[item.key] ?? item.defaultValue}
                          onChange={(e) => onParamChange(item.key, Number(e.target.value))}
                          className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer outline-none
                                     [&::-webkit-slider-thumb]:appearance-none
                                     [&::-webkit-slider-thumb]:w-3.5
                                     [&::-webkit-slider-thumb]:h-3.5
                                     [&::-webkit-slider-thumb]:rounded-full
                                     [&::-webkit-slider-thumb]:bg-[#f9cf00]
                                     [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.8)]
                                     [&::-webkit-slider-thumb]:transition-transform
                                     hover:[&::-webkit-slider-thumb]:scale-125"
                        />
                      </div>
                    </div>
                  ))}
                  {onResetParams && (
                    <button
                      onClick={onResetParams}
                      className="text-xs text-white/50 hover:text-white transition-colors mt-2 w-full text-center"
                    >
                      恢复默认预设
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
      <div className="mt-4 pt-3 border-t border-white/10">
        <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
      </div>
    </PanelShell>
  );
}

type StatsResult = Partial<import('@/types/api').ConvertResponse> & {
  fileSize?: number;
  processTimeMs?: number;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
  width?: number | null;
  height?: number | null;
  svgUrl?: string | null;
  upscaledUrl?: string | null;
  originalUrl?: string | null;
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
