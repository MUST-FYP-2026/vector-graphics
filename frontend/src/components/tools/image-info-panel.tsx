'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Image as ImageIcon, Layers, Clock, Loader2, Ruler, Palette, SlidersHorizontal } from 'lucide-react';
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
      <span className="flex items-center gap-1.5 text-white/70 shrink-0">
        {icon}
        {label}
      </span>
      <span className="text-white font-medium text-right truncate max-w-[160px]">{value}</span>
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
  return <div className="glass-card rounded-2xl p-4">{children}</div>;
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
  /** 自定义参数（用于高级设置） */
  customParams?: Record<string, number>;
  /** 参数改变时的回调 */
  onParamChange?: (key: string, val: number) => void;
  /** 恢复默认 */
  onResetParams?: () => void;
  /** 当前档位 key */
  mode?: string;
  /** 所有档位配置 */
  modes?: Record<string, { label: string }>;
  /** 档位切换 */
  onModeChange?: (mode: string) => void;
  /** 是否启用预处理 */
  usePreprocess?: boolean;
  /** 切换预处理开关 */
  onTogglePreprocess?: (val: boolean) => void;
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
  customParams,
  onParamChange,
  onResetParams,
  mode,
  modes,
  onModeChange,
  usePreprocess,
  onTogglePreprocess,
}: ImageInfoPanelProps) {
  const [info, setInfo] = useState<ImageInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);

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
        <>
          {/* 预设快捷按钮 */}
          {modes && mode && onModeChange && (
            <div className="flex gap-1.5 mb-3 mt-2">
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

          {/* AI 预处理开关 */}
          {onTogglePreprocess && (
            <div className="flex items-center justify-between py-2 border-t border-white/5 mt-1">
              <span className="text-xs text-white/80 flex flex-col gap-0.5">
                <span>启用 AI 图像预处理</span>
                <span className="text-[10px] text-white/40">平滑噪点，减少碎片路径</span>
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

          {/* 高级参数设置区（移到这里） */}
          {customParams && onParamChange && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <button 
                onClick={() => setAdvOpen(!advOpen)}
                className="flex items-center justify-between w-full text-xs font-medium text-white/80 hover:text-white transition-colors mb-2"
              >
                <span className="flex items-center gap-1.5"><SlidersHorizontal className="w-3.5 h-3.5" /> 高级参数</span>
                <span className="text-[10px] text-white/50">{advOpen ? '收起' : '展开'}</span>
              </button>
              
              {advOpen && (
                <div className="space-y-4 pt-2">
                  {[
                    { key: 'color_precision', label: '颜色精度', min: 1, max: 8, step: 1 },
                    { key: 'layer_difference', label: '图层差异', min: 1, max: 16, step: 1 },
                    { key: 'filter_speckle', label: '噪点过滤', min: 0, max: 10, step: 1 },
                    { key: 'length_threshold', label: '曲线平滑', min: 0.5, max: 10, step: 0.5 },
                  ].map(item => (
                    <div key={item.key}>
                      <div className="flex justify-between text-[11px] mb-2">
                        <span className="text-white/70">{item.label}</span>
                        <span className="text-[#f9cf00] font-medium">{customParams[item.key]}</span>
                      </div>
                      
                      {/* 美化后的滑杆 */}
                      <div className="relative flex items-center w-full h-4">
                        <input 
                          type="range" 
                          min={item.min} 
                          max={item.max} 
                          step={item.step}
                          value={customParams[item.key] || 0}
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

      {/* 预计耗时放在整个模块最下面 */}
      <div className="mt-4 pt-3 border-t border-white/10">
        <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
      </div>
      {params && Object.keys(params).length > 0 && !customParams && (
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
  colors: string[];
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
  const outSize =
    variant === 'svg' ? (svgStats?.fileSize ?? null) : bitmapSize;

  if (!result) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={effectiveInfo ? `${effectiveInfo.width} × ${effectiveInfo.height}` : '—'} />
      <InfoRow label="比例" value={effectiveInfo ? `${(effectiveInfo.width / effectiveInfo.height).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={file?.name.split('.').pop()?.toUpperCase() || '—'} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />

      <SectionTitle>{t.output}</SectionTitle>
      {loading && (
        <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />
      )}
      <InfoRow
        label={t.dimensions}
        value={outW && outH ? `${outW} × ${outH}` : '—'}
      />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      
      {variant === 'svg' && svgStats && (
        <>
          <InfoRow label={t.colors} value={`${svgStats.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(svgStats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(svgStats.nodeCount)} />
          <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
          <InfoRow 
            label="平均复杂度" 
            value={`${(svgStats.nodeCount / Math.max(1, svgStats.pathCount)).toFixed(1)} 节点/路径`} 
          />
          <InfoRow 
            label="路径密度" 
            value={outW && outH ? `${(svgStats.pathCount / ((outW * outH) / 1000000)).toFixed(1)} 路径/Mpx` : '—'} 
          />
        </>
      )}


      {svgStats && svgStats.colors && svgStats.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{svgStats.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {svgStats.colors.map((c, i) => (
              <div 
                key={i} 
                className="w-full pt-[100%] rounded-[3px] border border-white/10 relative group cursor-pointer shadow-sm hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
                title={c}
              >
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/20 transition-colors rounded-[3px]" />
              </div>
            ))}
          </div>
          {svgStats.colorCount > 64 && <div className="text-[10px] text-white/40 text-right mt-1.5">...还有 {svgStats.colorCount - 64} 种</div>}
        </div>
      )}

      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {variant === 'bitmap' && effectiveInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / effectiveInfo.width).toFixed(1)}x`} />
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
      <InfoRow label="比例" value={aspect} />
      <InfoRow label="像素总量" value={`${((source.width * source.height) / 1000000).toFixed(2)} Mpx`} />

      {stats && (
        <>
          <SectionTitle>{t.svgStructure}</SectionTitle>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} icon={<Palette className="w-3 h-3" />} />
        </>
      )}


      {stats && stats.colors && stats.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{stats.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {stats.colors.map((c, i) => (
              <div 
                key={i} 
                className="w-full pt-[100%] rounded-[3px] border border-white/10 relative group cursor-pointer shadow-sm hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
                title={c}
              >
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/20 transition-colors rounded-[3px]" />
              </div>
            ))}
          </div>
          {stats.colorCount > 64 && <div className="text-[10px] text-white/40 text-right mt-1.5">...还有 {stats.colorCount - 64} 种</div>}
        </div>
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
      <InfoRow label="比例" value={`${(source.width / source.height).toFixed(2)} : 1`} />
      <InfoRow label="格式" value="SVG" />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />
      {stats && (
        <>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} />
          <InfoRow label="平均复杂度" value={`${(stats.nodeCount / Math.max(1, stats.pathCount)).toFixed(1)} 节点/路径`} />
        </>
      )}

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.dimensions} value={outW && outH ? `${outW} × ${outH}` : '—'} />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value="PNG" />
      <InfoRow label={t.size} value={pngSize ? formatBytes(pngSize) : '—'} />
      <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />

      <SectionTitle>{t.process}</SectionTitle>
      <InfoRow label={t.scale} value={scaleLabel} />

      {inputSize > 0 && pngSize && pngSize > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="text-xs text-white/70 mb-1 flex justify-between">
            <span>体积变化</span>
            <span className={`font-bold ${pngSize < inputSize ? 'text-emerald-400' : 'text-amber-400'}`}>
              {pngSize < inputSize ? '↓' : '↑'}{Math.round(Math.abs(1 - pngSize / inputSize) * 100)}%
            </span>
          </div>
          <div className="text-[11px] text-white/50 text-right">
            {formatBytes(inputSize)} → <span className="text-white font-medium">{formatBytes(pngSize)}</span>
          </div>
        </div>
      )}
    </PanelShell>
  );
}
