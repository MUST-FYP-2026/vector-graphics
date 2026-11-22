'use client';

import { toast } from '@/lib/toast-store';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { ImageViewer } from '@/components/image-viewer';
import { ParticleProgress } from '@/components/particle-progress';
import {
  convertImage,
  convertImageSuperSvg,
  checkSupersvgHealth,
  type ConvertEngine,
} from '@/lib/api/conversion';
import { getMyFiles } from '@/lib/api/files';
import { assetUrl } from '@/lib/api/client';
import { downloadFile } from '@/lib/utils';
import { useGenerationProgress } from '@/hooks/use-generation-progress';
import { useAuthStore } from '@/stores/auth-store';
import type { ConvertResponse } from '@/types/api';
import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, FileImage, SlidersHorizontal, ChevronDown, PanelRightOpen, ChevronRight, ChevronLeft, AlertTriangle } from 'lucide-react';
import { SvgToPngPanel } from '@/components/svg-to-png-panel';
import { ImageInfoPanel, ResultStats } from '@/components/tools/image-info-panel';
import { SaveNameDialog } from '@/components/save-name-dialog';
import { commitFile } from '@/lib/api/files';

const MODES = {
  standard: {
    label: '标准',
    short: '快速转换',
    description: '快速矢量化，文件小，适合图标、Logo 等简单图形',
    suitable: '图标、Logo、简单插画',
    output: '文件最小，速度最快',
    estimate: '约 1-5 秒',
    estSec: 5,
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
    description: '保留更多颜色和细节，适合有渐变的插画',
    suitable: '插画、有渐变的图片',
    output: '文件中等，细节丰富',
    estimate: '约 5-30 秒',
    estSec: 30,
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
    short: '极致细节',
    description: '最大程度还原细节，渐变过渡更平滑，文件最大，适合专业场景',
    suitable: '需要印刷、专业设计',
    output: '文件最大，渐变最平滑',
    estimate: '约 1-3 分钟',
    estSec: 120,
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

/**
 * VTracer 高级参数的服务端默认值（不传时服务端即按这些值执行）。
 * 前端只在用户改动后才写入 params，未改动则沿用服务端默认，行为完全等价。
 */
const VTRACER_ADVANCED_DEFAULTS = {
  corner_threshold: 60,
  path_precision: 3,
  mode: 'spline',
  hierarchical: 'stacked',
  colormode: 'color',
} as const;

type VtracerAdvanced = Partial<{
  color_precision: number;
  layer_difference: number;
  length_threshold: number;
  filter_speckle: number;
  corner_threshold: number;
  path_precision: number;
  mode: 'spline' | 'polygon' | 'none';
  hierarchical: 'stacked' | 'cutout';
  colormode: 'color' | 'binary';
}>;

/** SuperSVG 高级参数：均为档位已有或服务端未暴露的项 */
type SupersvgAdvanced = Partial<{
  path_num: number;
  optimize_iter: number;
  refine_paths_per_segment: number;
  refine_batch_size: number;
  tile: number;
}>;

type ModeKey = keyof typeof MODES;
const MODE_KEYS: ModeKey[] = ['standard', 'high', 'ultra'];

function ModeSelector({ value, onChange }: { value: ModeKey; onChange: (v: ModeKey) => void }) {
  const index = MODE_KEYS.indexOf(value);
  return (
    <div className="relative grid grid-cols-3 w-full md:w-[360px] rounded-full bg-white/5 border border-white/10 p-1 select-none">
      <div
        className="absolute top-1 bottom-1 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/50 transition-all duration-300 ease-out pointer-events-none"
        style={{ left: `calc(4px + ${index} * (100% - 8px) / 3)`, width: `calc((100% - 8px) / 3)` }}
      />
      {MODE_KEYS.map((key) => {
        const active = key === value;
        const mode = MODES[key];
        return (
          <div key={key} className="relative group/mode">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(key); }}
              className={`relative z-10 w-full px-3 py-1.5 rounded-full text-sm font-medium text-center transition-colors ${
                active ? 'text-[#f9cf00]' : 'text-white/70 hover:text-white'
              }`}
            >
              {mode.label}
            </button>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-72 p-4 rounded-xl bg-[#15161a] border border-white/10 shadow-2xl opacity-0 invisible group-hover/mode:opacity-100 group-hover/mode:visible transition-all duration-200 pointer-events-none z-50">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="w-9 h-9 rounded-lg bg-[#f9cf00]/15 flex items-center justify-center text-[#f9cf00] shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-white">{mode.label}</h4>
                  <p className="text-xs text-white/40">{mode.short}</p>
                </div>
              </div>
              <p className="text-xs text-white/70 leading-relaxed mb-3">{mode.description}</p>
              <div className="flex flex-col gap-1.5 text-xs pt-3 border-t border-white/5">
                <div className="flex justify-between"><span className="text-white/40">适合</span><span className="text-white/80">{mode.suitable}</span></div>
                <div className="flex justify-between"><span className="text-white/40">输出</span><span className="text-white/60 text-[10px]">{mode.output}</span></div>
                <div className="flex justify-between items-center"><span className="text-white/40 flex items-center gap-1"><Clock className="w-3 h-3" /> 预计</span><span className="text-[#f9cf00] font-medium">{mode.estimate}</span></div>
              </div>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px w-3 h-3 bg-[#15161a] border-r border-b border-white/10 rotate-45" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** SuperSVG（云 GPU）档位：以 SVG 路径数控制精细度 */
const SUPERSVG_MODES = {
  fast: {
    label: '精简',
    short: '快速出稿',
    estimate: '约 3-6 分钟',
    estSec: 270,
    description: '路径数 1200、40 次微调迭代。适合先确认整体构图，满意后再提高精细度',
    suitable: '草稿、预览',
    output: '路径 1200 · 体积最小',
    params: {
      path_num: 1200,
      optimize_iter: 40,
      refine_paths_per_segment: 20,
    },
  },
  normal: {
    label: '标准',
    short: '细节均衡',
    estimate: '约 8-15 分钟',
    estSec: 690,
    description: '路径数 2600、70 次微调迭代。细节与耗时平衡，日常转换推荐',
    suitable: '插画、图标',
    output: '路径 2600 · 体积适中',
    params: {
      path_num: 2600,
      optimize_iter: 70,
      refine_paths_per_segment: 40,
    },
  },
  fine: {
    label: '精细',
    short: '细节最丰富',
    estimate: '约 20-35 分钟',
    estSec: 1650,
    description: '路径数 5000（服务端上限）、100 次微调迭代。耗时最长，适合最终成稿',
    suitable: '成稿、出版级',
    output: '路径 5000 · 体积最大',
    params: {
      path_num: 5000,
      optimize_iter: 100,
      refine_paths_per_segment: 64,
    },
  },
} as const;

type SupersvgModeKey = keyof typeof SUPERSVG_MODES;
const SUPERSVG_MODE_KEYS: SupersvgModeKey[] = ['fast', 'normal', 'fine'];

/** 引擎选择器：VTracer（本机 CPU） / SuperSVG（云 GPU） */
function EngineSelector({
  value,
  onChange,
}: {
  value: ConvertEngine;
  onChange: (v: ConvertEngine) => void;
}) {
  const items: { key: ConvertEngine; label: string; hint: string }[] = [
    { key: 'vtracer', label: 'VTracer', hint: '本机 CPU · 秒级' },
    { key: 'supersvg', label: 'SuperSVG', hint: '云 GPU · 分钟级' },
  ];
  return (
    <div className="flex w-full md:inline-flex md:w-auto rounded-full bg-white/5 border border-white/10 p-1 select-none">
      {items.map((it) => {
        const active = it.key === value;
        return (
          <button
            key={it.key}
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(it.key); }}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
              active ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]' : 'text-white/70 hover:text-white'
            }`}
          >
            {it.label}
            <span className="text-[10px] opacity-60">{it.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

/** SuperSVG 档位选择器 */
function SupersvgModeSelector({
  value,
  onChange,
}: {
  value: SupersvgModeKey;
  onChange: (v: SupersvgModeKey) => void;
}) {
  return (
    <div className="flex w-full md:inline-flex md:w-auto rounded-full bg-white/5 border border-white/10 p-1 select-none">
      {SUPERSVG_MODE_KEYS.map((key) => {
        const active = key === value;
        const m = SUPERSVG_MODES[key];
        return (
          <div key={key} className="relative group/mode">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(key); }}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                active ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]' : 'text-white/70 hover:text-white'
              }`}
            >
              {m.label}
            </button>
            {/* 与 VTracer 档位一致的提示栏 */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-72 p-4 rounded-xl bg-[#15161a] border border-white/10 shadow-2xl opacity-0 invisible group-hover/mode:opacity-100 group-hover/mode:visible transition-all duration-200 pointer-events-none z-50">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="w-9 h-9 rounded-lg bg-[#f9cf00]/15 flex items-center justify-center text-[#f9cf00] shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-semibold text-sm text-white">{m.label}</h4>
                  <p className="text-xs text-white/40">{m.short}</p>
                </div>
              </div>
              <p className="text-xs text-white/70 leading-relaxed mb-3">{m.description}</p>
              <div className="flex flex-col gap-1.5 text-xs pt-3 border-t border-white/5">
                <div className="flex justify-between"><span className="text-white/40">适合</span><span className="text-white/80">{m.suitable}</span></div>
                <div className="flex justify-between"><span className="text-white/40">输出</span><span className="text-white/60">{m.output}</span></div>
                <div className="flex justify-between items-center">
                  <span className="text-white/40 flex items-center gap-1"><Clock className="w-3 h-3" /> 预计</span>
                  <span className="text-[#f9cf00] font-medium">{m.estimate}</span>
                </div>
              </div>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px w-3 h-3 bg-[#15161a] border-r border-b border-white/10 rotate-45" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** 高级设置 · 滑块行 */
function AdvSlider({
  label, hint, min, max, step = 1, value, onChange,
}: {
  label: string; hint?: string; min: number; max: number; step?: number;
  value: number; onChange: (v: number) => void;
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="flex items-center gap-4">
      <div className="w-[150px] shrink-0">
        <div className="text-xs text-white/80">{label}</div>
        {hint && <div className="text-[10px] text-white/35 mt-0.5 leading-tight">{hint}</div>}
      </div>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          // 已选区间用品牌黄填充，未选区间保持淡白，避免整条轨道都是高饱和黄
          background: `linear-gradient(to right, rgba(249,207,0,0.85) ${pct}%, rgba(255,255,255,0.10) ${pct}%)`,
        }}
        className="flex-1 h-[3px] rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#f9cf00]
          [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:transition-transform
          [&::-webkit-slider-thumb]:shadow-[0_0_0_3px_rgba(249,207,0,0.12)]
          [&::-webkit-slider-thumb]:hover:scale-125
          [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:h-3
          [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0
          [&::-moz-range-thumb]:bg-[#f9cf00] [&::-moz-range-thumb]:cursor-pointer
          [&::-moz-range-track]:bg-transparent"
      />
      <span className="w-11 text-right text-xs font-mono text-[#f9cf00] tabular-nums">{value}</span>
    </div>
  );
}

/** 高级设置 · 分段选择（选项少，胶囊组比原生下拉更贴合整体风格） */
function AdvSegmented({
  label, hint, value, options, onChange,
}: {
  label: string; hint?: string; value: string;
  options: { value: string; label: string }[]; onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <div className="w-[150px] shrink-0">
        <div className="text-xs text-white/80">{label}</div>
        {hint && <div className="text-[10px] text-white/35 mt-0.5 leading-tight">{hint}</div>}
      </div>
      <div className="inline-flex rounded-full bg-white/[0.03] border border-white/10 p-0.5">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                active
                  ? 'bg-[#f9cf00]/15 border-[#f9cf00]/40 text-[#f9cf00]'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 高级设置折叠面板：仅记录用户改动过的项，可一键恢复预设 */
function AdvancedSettings({
  engine, vtracer, vtracerBase, supersvg, supersvgBase, usePreprocess,
  onChangeVtracer, onChangeSupersvg, onTogglePreprocess, onReset,
}: {
  engine: ConvertEngine;
  vtracer: VtracerAdvanced;
  vtracerBase: Record<string, number>;
  supersvg: SupersvgAdvanced;
  supersvgBase: { path_num: number; optimize_iter: number; refine_paths_per_segment: number };
  usePreprocess: boolean;
  onChangeVtracer: (v: VtracerAdvanced) => void;
  onChangeSupersvg: (v: SupersvgAdvanced) => void;
  onTogglePreprocess: (v: boolean) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const customCount = Object.keys(vtracer).length + Object.keys(supersvg).length;
  // SuperSVG 组合复杂度：path_num × (1 + optimize_iter)，与云服务端校验保持一致
  const svgPathNum = supersvg.path_num ?? supersvgBase.path_num;
  const svgOptIter = supersvg.optimize_iter ?? supersvgBase.optimize_iter;
  const supersvgComplexity = svgPathNum * (1 + svgOptIter);
  const supersvgComplexityExceeded = supersvgComplexity > 505000;

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 -ml-2.5 px-2.5 py-1 rounded-lg text-xs text-white/50 hover:text-white/90 hover:bg-white/5 transition-colors"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        高级设置
        {customCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/40 text-[#f9cf00] text-[10px]">
            已自定义 {customCount} 项
          </span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-2 p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3.5">
          {engine === 'vtracer' ? (
            <>
              {/* 图像预处理：引导滤波 + 颜色量化，仅 VTracer 生效 */}
              <div className="flex items-center justify-between py-1">
                <div className="w-[150px] shrink-0">
                  <div className="text-xs text-white/80">图像预处理</div>
                  <div className="text-[10px] text-white/35 mt-0.5 leading-tight">引导滤波 + 颜色量化，减少碎片化路径</div>
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePreprocess(!usePreprocess)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 focus:outline-none ${
                    usePreprocess ? 'bg-[#f9cf00]' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                      usePreprocess ? 'translate-x-2' : '-translate-x-2'
                    }`}
                  />
                </button>
              </div>

              {/* 档位基础参数：默认取当前档位预设，改动后写入请求 */}
              <AdvSlider
                label="颜色精度" hint="颜色量化等级，越高保留越多颜色"
                min={1} max={8}
                value={vtracer.color_precision ?? vtracerBase.color_precision}
                onChange={(v) => onChangeVtracer({ ...vtracer, color_precision: v })}
              />
              <AdvSlider
                label="图层差异" hint="相邻图层合并阈值，越低细节越多"
                min={1} max={16}
                value={vtracer.layer_difference ?? vtracerBase.layer_difference}
                onChange={(v) => onChangeVtracer({ ...vtracer, layer_difference: v })}
              />
              <AdvSlider
                label="噪点过滤" hint="过滤孤立小斑点，越大越干净"
                min={0} max={10}
                value={vtracer.filter_speckle ?? vtracerBase.filter_speckle}
                onChange={(v) => onChangeVtracer({ ...vtracer, filter_speckle: v })}
              />
              <AdvSlider
                label="曲线平滑" hint="长度阈值，越大曲线越简化"
                min={0.5} max={10} step={0.5}
                value={vtracer.length_threshold ?? vtracerBase.length_threshold}
                onChange={(v) => onChangeVtracer({ ...vtracer, length_threshold: v })}
              />

              <AdvSlider
                label="角点阈值" hint="越低越贴合轮廓细节，越高越平滑"
                min={0} max={180}
                value={vtracer.corner_threshold ?? VTRACER_ADVANCED_DEFAULTS.corner_threshold}
                onChange={(v) => onChangeVtracer({ ...vtracer, corner_threshold: v })}
              />
              <AdvSlider
                label="坐标精度" hint="小数位数，调低显著减小体积"
                min={0} max={8}
                value={vtracer.path_precision ?? VTRACER_ADVANCED_DEFAULTS.path_precision}
                onChange={(v) => onChangeVtracer({ ...vtracer, path_precision: v })}
              />
              <AdvSegmented
                label="输出模式" hint="贝塞尔曲线或多边形"
                value={vtracer.mode ?? VTRACER_ADVANCED_DEFAULTS.mode}
                options={[
                  { value: 'spline', label: '贝塞尔曲线' },
                  { value: 'polygon', label: '多边形' },
                  { value: 'none', label: '不做平滑' },
                ]}
                onChange={(v) => onChangeVtracer({ ...vtracer, mode: v as VtracerAdvanced['mode'] })}
              />
              <AdvSegmented
                label="图层模式" hint="镂空适合图标，文件更小"
                value={vtracer.hierarchical ?? VTRACER_ADVANCED_DEFAULTS.hierarchical}
                options={[
                  { value: 'stacked', label: '堆叠' },
                  { value: 'cutout', label: '镂空' },
                ]}
                onChange={(v) => onChangeVtracer({ ...vtracer, hierarchical: v as VtracerAdvanced['hierarchical'] })}
              />
              <AdvSegmented
                label="颜色模式" hint="黑白适合 Logo，输出更干净"
                value={vtracer.colormode ?? VTRACER_ADVANCED_DEFAULTS.colormode}
                options={[
                  { value: 'color', label: '彩色' },
                  { value: 'binary', label: '黑白' },
                ]}
                onChange={(v) => onChangeVtracer({ ...vtracer, colormode: v as VtracerAdvanced['colormode'] })}
              />
            </>
          ) : (
            <>
              <AdvSlider
                label="路径数" hint="决定超像素段数（÷64），最有效"
                min={100} max={5000} step={100}
                value={supersvg.path_num ?? supersvgBase.path_num}
                onChange={(v) => onChangeSupersvg({ ...supersvg, path_num: v })}
              />
              <AdvSlider
                label="微调迭代" hint="每次迭代=一次完整渲染，很耗时"
                min={0} max={200} step={10}
                value={supersvg.optimize_iter ?? supersvgBase.optimize_iter}
                onChange={(v) => onChangeSupersvg({ ...supersvg, optimize_iter: v })}
              />
              <AdvSlider
                label="refine 路径数" hint="路径数较大时基本不生效"
                min={1} max={64}
                value={supersvg.refine_paths_per_segment ?? supersvgBase.refine_paths_per_segment}
                onChange={(v) => onChangeSupersvg({ ...supersvg, refine_paths_per_segment: v })}
              />
              <AdvSlider
                label="推理批大小" hint="只影响显存与速度，不影响质量"
                min={1} max={256} step={16}
                value={supersvg.refine_batch_size ?? 64}
                onChange={(v) => onChangeSupersvg({ ...supersvg, refine_batch_size: v })}
              />

              <AdvSegmented
                label="分块增强" hint="把 512 预算用在局部，等效分辨率翻倍，路径数均分到每块"
                value={String(supersvg.tile ?? 1)}
                options={[
                  { value: '1', label: '关闭' },
                  { value: '2', label: '2×2' },
                  { value: '3', label: '3×3' },
                ]}
                onChange={(v) => onChangeSupersvg({ ...supersvg, tile: Number(v) })}
              />

              {supersvgComplexityExceeded && (
                <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-[11px] text-red-300 leading-relaxed">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  路径数 × 微调迭代的组合已超出云服务复杂度上限（等价于精细档 5000 路径 / 100 迭代），提交将被拒绝，请降低路径数或迭代次数。
                </div>
              )}
            </>
          )}

          {customCount > 0 && (
            <div className="pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 -ml-2 px-2 py-0.5 rounded-lg text-xs text-white/50 hover:text-white/90 hover:bg-white/5 transition-colors"
              >
                <RefreshCw className="w-3 h-3" /> 恢复预设
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ImageToSvgPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const fileIdParam = searchParams.get('fileId');
  const [initialSvgContent, setInitialSvgContent] = useState('');
  const [initialPreviewUrl, setInitialPreviewUrl] = useState('');
  const [loadingInitialSvg, setLoadingInitialSvg] = useState(false);
  const [loadingInitialImg, setLoadingInitialImg] = useState(false);
  const [initialSvgName, setInitialSvgName] = useState('');
  const initialTab: 'img2svg' | 'svg2png' =
    tabParam === 'svg2png' ? 'svg2png' : 'img2svg';
  const [tab, setTab] = useState<'img2svg' | 'svg2png'>(initialTab);
  // 命名对话框
  const [dialogMode, setDialogMode] = useState<'download' | 'save' | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const token = useAuthStore((s) => s.token);
  const [mode, setMode] = useState<ModeKey>('standard');
  // 图像预处理（引导滤波 + 颜色量化），仅 VTracer 引擎生效
  const [usePreprocess, setUsePreprocess] = useState(false);
  // 矢量化引擎：vtracer（本机 CPU） / supersvg（云机 GPU）
  const [engine, setEngine] = useState<ConvertEngine>('vtracer');
  const [svgMode, setSvgMode] = useState<SupersvgModeKey>('normal');
  // 高级设置：只记录用户改动过的项，未改动则不传（沿用服务端默认）
  const [advVtracer, setAdvVtracer] = useState<VtracerAdvanced>({});
  const [advSupersvg, setAdvSupersvg] = useState<SupersvgAdvanced>({});
  const [gpuStatus, setGpuStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [result, setResult] = useState<ConvertResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [viewerDownload, setViewerDownload] = useState<string | undefined>();
  const [downloading, setDownloading] = useState(false);
  const [statsOpen, setStatsOpen] = useState(true);

  // 进度条
  const genProgress = useGenerationProgress();
  const abortRef = useRef<AbortController | null>(null);
  const pendingResultRef = useRef<ConvertResponse | null>(null);

  // 切到 SuperSVG 引擎时探测云机服务是否就绪（云机关机 / 隧道未建立 → offline）
  useEffect(() => {
    if (engine !== 'supersvg') return;
    let cancelled = false;
    setGpuStatus('checking');
    checkSupersvgHealth()
      .then((r) => { if (!cancelled) setGpuStatus(r.available ? 'online' : 'offline'); })
      .catch(() => { if (!cancelled) setGpuStatus('offline'); });
    return () => { cancelled = true; };
  }, [engine]);

  // URL 的 tab 参数变化时同步 state（导航栏切换 tab 时生效）
  useEffect(() => {
    const newTab = tabParam === 'svg2png' ? 'svg2png' : 'img2svg';
    setTab(newTab);
  }, [tabParam]);

  // 需求 8：从 URL 的 fileId 加载文件
  useEffect(() => {
    if (!fileIdParam || !token) return;
    const id = Number(fileIdParam);
    if (isNaN(id)) return;

    (async () => {
      try {
        const allFiles = await getMyFiles();
        const found = allFiles.find((x) => x.id === id);
        if (!found) {
          setError('文件不存在');
          return;
        }

          if (tab === 'img2svg') {
            // 2026-10-18 修复：如果是超分（AI增强）保存的文件，真正的图在 svgUrl 里
            const isUpscaled = found.source === 'upscale' && !!found.svgUrl;
            const targetUrl = isUpscaled ? found.svgUrl : found.originalUrl;
            
            if (targetUrl) {
              setLoadingInitialImg(true);
              try {
                const url = assetUrl(targetUrl);
                const res = await fetch(url);
                const blob = await res.blob();
                
                // 超分结果是 PNG，确保传给后端时文件名后缀正确
                let fileName = found.name;
                if (isUpscaled && !fileName.toLowerCase().endsWith('.png')) {
                  fileName = fileName.replace(/\.[^.]+$/, '') + '.png';
                }
                
                const fileObj = new File([blob], fileName, { type: blob.type });
                setFile(fileObj);
                setPreview(URL.createObjectURL(blob));
              } finally {
                setLoadingInitialImg(false);
              }
            }
          } else if (tab === 'svg2png' && found.svgUrl) {
          // ① 先立即设缩略图 URL（秒显）
          setInitialPreviewUrl(
            found.thumbnailUrl ? assetUrl(found.thumbnailUrl) : ''
          );
          setInitialSvgName(found.name.replace(/\.svg$/i, ''));

          // ② 后台 fetch 完整 SVG
          setLoadingInitialSvg(true);
          try {
            const res = await fetch(assetUrl(found.svgUrl));
            const text = await res.text();
            setInitialSvgContent(text);
          } catch {
            setError('加载完整 SVG 失败');
          } finally {
            setLoadingInitialSvg(false);
          }
        }
      } catch {
        setError('加载文件失败');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileIdParam, tab, token]);

  const onDrop = useCallback((accepted: File[]) => {
    const f = accepted[0];
    if (!f) return;
    // 立即更新 UI 状态（按钮可用）
    setFile(f);
    setResult(null);
    setError('');
    setPreview('');
    // 延迟生成预览，避免阻塞主线程
    setTimeout(() => {
      setPreview(URL.createObjectURL(f));
    }, 0);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
  });

  const handleConvert = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) { router.push('/login'); return; }
    if (!file) { setError('请先选择图片'); return; }

    // 重置所有状态（防止上次残留）
    pendingResultRef.current = null;
    setError('');
    // 复用三处工具页共用的进度 hook；额外传入当前档位的预估耗时，
    // 让进度按它线性推进（SuperSVG 是分钟级任务，不传则走 hook 内部分段曲线）
    await genProgress.start({
      estimateSec: engine === 'supersvg' ? SUPERSVG_MODES[svgMode].estSec : MODES[mode].estSec,
    });

    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res =
        engine === 'supersvg'
          ? await convertImageSuperSvg(
              file,
              // SuperSVG 参数由服务端 SuperSvgParams 校验（后端原样透传）
              { ...SUPERSVG_MODES[svgMode].params, ...advSupersvg },
              controller.signal
            )
          : await convertImage(
              file,
              // VTracer 参数原样透传；高级项仅在用户改动后写入，未改动沿用档位/服务端默认
              { ...MODES[mode].params, ...advVtracer, use_preprocess: usePreprocess },
              controller.signal
            );
      if (res.status === 'success' && res.originalUrl && res.svgUrl) {
        // 移除了 preloadImage，直接交给 img 标签去加载，避免大文件 fetch 超时和 CORS 报错
        await genProgress.complete();
        setResult(res);
        // genProgress.close(); 等待图片渲染完成后再关闭
        setLoading(false);
      } else {
        setError(res.message || '转换失败');
        genProgress.close();
        setLoading(false);
      }
    } catch (err) {
      genProgress.close();
      setLoading(false);
      if (err instanceof Error && err.name === 'AbortError') {
        // 用户主动取消
      } else {
        setError(err instanceof Error ? err.message : '转换失败');
      }
    } finally {
      abortRef.current = null;
    }
  };

  const handleRegatherComplete = () => {
    const res = pendingResultRef.current;
    if (res) {
      setResult(res);
      pendingResultRef.current = null;
    }
    setLoading(false);
    genProgress.close();
  };

  const handleCancel = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    pendingResultRef.current = null;
    genProgress.close();
    setLoading(false);
  };

  const handleDownloadSvg = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!result?.svgUrl) return;
    setDialogMode('download');
  };

  const handleSaveClick = () => {
    if (!result?.fileId) return;
    setDialogMode('save');
  };

  const handleDialogConfirm = async (finalName: string) => {
    if (!result) return;
    const mode = dialogMode;
    setDialogMode(null);

    if (mode === 'download') {
      setDownloading(true);
      try {
        const name = finalName.endsWith('.svg') ? finalName : `${finalName}.svg`;
        await downloadFile(assetUrl(result.svgUrl!), name);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '下载失败');
      } finally {
        setDownloading(false);
      }
      return;
    }

    if (mode === 'save') {
      setSaving(true);
      try {
        const name = finalName.endsWith('.svg') ? finalName : `${finalName}.svg`;
        await commitFile(result.fileId, name);
        setSavedMsg('已保存到我的文件');
        setSaved(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '保存失败');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleDialogCancel = () => setDialogMode(null);

  const clearAll = () => { setFile(null); setPreview(''); setResult(null); setError(''); setSaved(false); setSavedMsg(''); };
  const openViewer = (src: string, download?: string) => { setViewerSrc(src); setViewerDownload(download); };

  return (
    <>
      <Header />


      {tab === 'img2svg' && (
      <>
      <main className="min-h-[calc(100vh-64px)] py-6 px-4 md:py-12 md:px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-6xl mx-auto">
          <div className="text-center mb-6 md:mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-4">
              <Sparkles className="w-4 h-4 text-[#f9cf00]" /> {engine === 'supersvg' ? 'SuperSVG 矢量化（云 GPU）' : 'VTracer 矢量化'}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">图片转 SVG</h1>
            <p className="text-[#f2f2f2]/50">上传图片，一键生成矢量图形</p>
          </div>

          {!result ? (
            <div className={file ? 'grid md:grid-cols-[1fr_300px] gap-6 items-start' : ''}>
              <div className="glass-card rounded-2xl">
                <div
                  {...getRootProps()}
                  className={`group/upload cursor-pointer transition-all rounded-t-2xl ${isDragActive ? 'bg-[#f9cf00]/5' : 'hover:bg-white/[0.02]'}`}
                >
                  <input {...getInputProps()} />
                  <div className="py-10 px-4 md:py-16 md:px-6">
                    {loadingInitialImg ? (
                      <div className="flex flex-col items-center justify-center gap-3 py-16 text-white/60">
                        <div className="w-8 h-8 border-2 border-white/20 border-t-[#f9cf00] rounded-full animate-spin" />
                        <p className="text-sm">正在加载图片…</p>
                      </div>
                    ) : preview ? (
                      <div className="relative">
                        <img
                          src={preview}
                          alt="预览"
                          className={`max-h-96 mx-auto rounded-xl transition-all ${error ? 'opacity-40' : ''}`}
                        />
                        {error && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleConvert(e); }}
                            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 rounded-xl group/retry"
                          >
                            <div className="w-16 h-16 rounded-full bg-[#f9cf00]/20 border-2 border-[#f9cf00] flex items-center justify-center group-hover/retry:bg-[#f9cf00]/30 transition-colors">
                              <RefreshCw className="w-7 h-7 text-[#f9cf00]" />
                            </div>
                            <span className="text-white font-medium">点击重试</span>
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); clearAll(); }}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 backdrop-blur flex items-center justify-center hover:bg-black/80 transition-colors z-10"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="relative w-20 h-20 mx-auto mb-6 rounded-2xl bg-white/5 flex items-center justify-center">
                          <ImagePlus className={`absolute w-10 h-10 text-[#f2f2f2]/40 transition-opacity duration-500 ${isDragActive ? 'opacity-0' : 'opacity-100 group-hover/upload:opacity-0'}`} />
                          <FolderUp className={`absolute w-10 h-10 text-[#f9cf00] transition-opacity duration-500 ${isDragActive ? 'opacity-100' : 'opacity-0 group-hover/upload:opacity-100'}`} />
                        </div>
                        <div className="relative h-7 mb-2">
                          <span className={`absolute inset-0 flex items-center justify-center text-lg font-medium transition-opacity duration-500 ${isDragActive ? 'opacity-0' : 'opacity-100 group-hover/upload:opacity-0'}`}>快速生成图片</span>
                          <span className={`absolute inset-0 flex items-center justify-center text-lg font-medium transition-opacity duration-500 ${isDragActive ? 'opacity-100' : 'opacity-0 group-hover/upload:opacity-100'}`}>{isDragActive ? '松开以上传' : '点击、拖拽或粘贴图片至此'}</span>
                        </div>
                        <p className="text-sm text-[#f2f2f2]/40">支持 PNG / JPG / WebP · 最大 50MB</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="border-t border-dashed border-white/15" />
                <div className="p-4 rounded-b-2xl">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="w-full md:w-auto"><EngineSelector value={engine} onChange={setEngine} /></div>
                      {engine === 'vtracer' ? (
                        // 切换档位即回到该档位的预设，清空高级自定义
                        <div className="w-full md:w-auto"><ModeSelector value={mode} onChange={(v) => { setMode(v); setAdvVtracer({}); }} /></div>
                      ) : (
                        <div className="w-full md:w-auto"><SupersvgModeSelector value={svgMode} onChange={(v) => { setSvgMode(v); setAdvSupersvg({}); }} /></div>
                      )}
                    </div>
                    <div className="flex items-center gap-4 ml-auto">
                      {file && <span className="text-xs text-[#f2f2f2]/50 truncate max-w-[240px]">{file.name} · {(file.size / 1024).toFixed(1)} KB</span>}
                      <button
                        onClick={handleConvert}
                        disabled={loading || !file || !!error || (engine === 'supersvg' && gpuStatus !== 'online')}
                        className="btn-primary"
                      >
                        {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> 转换中</> : <>开始生成 <ArrowRight className="w-4 h-4" /></>}
                      </button>
                    </div>
                  </div>
                  {engine === 'supersvg' && (
                    <div className="mt-3 flex items-center gap-2 text-xs">
                      {gpuStatus === 'checking' && (
                        <span className="text-[#f2f2f2]/50 flex items-center gap-1.5">
                          <Loader2 className="w-3 h-3 animate-spin" /> 正在探测云机 GPU 服务…
                        </span>
                      )}
                      {gpuStatus === 'online' && (
                        <span className="text-emerald-400 flex items-center gap-1.5">
                          <Check className="w-3 h-3" /> GPU 服务已就绪 · {SUPERSVG_MODES[svgMode].estimate} · {SUPERSVG_MODES[svgMode].description}
                        </span>
                      )}
                      {gpuStatus === 'offline' && (
                        <span className="text-amber-400">
                          云机 GPU 服务未就绪：请先开机 AutoDL 实例，并建立 8002 端口转发隧道后重试
                        </span>
                      )}
                    </div>
                  )}

                  {/* 高级设置：折叠面板，默认收起；只在用户改动后把该项写进请求参数 */}
                  <AdvancedSettings
                    engine={engine}
                    vtracer={advVtracer}
                    vtracerBase={MODES[mode].params}
                    supersvg={advSupersvg}
                    supersvgBase={SUPERSVG_MODES[svgMode].params}
                    usePreprocess={usePreprocess}
                    onChangeVtracer={setAdvVtracer}
                    onChangeSupersvg={setAdvSupersvg}
                    onTogglePreprocess={setUsePreprocess}
                    onReset={() => {
                      if (engine === 'vtracer') { setAdvVtracer({}); setUsePreprocess(false); }
                      else setAdvSupersvg({});
                    }}
                  />

                  {error && <div className="mt-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">{error}</div>}
                </div>
              </div>
              <ImageInfoPanel
                file={file}
                engine={engine}
                modeLabel={engine === 'supersvg' ? SUPERSVG_MODES[svgMode].label : MODES[mode].label}
                estimate={engine === 'supersvg' ? SUPERSVG_MODES[svgMode].estimate : MODES[mode].estimate}
                params={engine === 'supersvg' ? { ...SUPERSVG_MODES[svgMode].params, ...advSupersvg } : { ...MODES[mode].params, ...advVtracer }}
              />
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-6 items-start relative">
              <div className="flex-1 min-w-0 glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-semibold">转换结果</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/40 text-[#f9cf00] text-xs font-medium">{engine === 'supersvg' ? `SuperSVG · ${SUPERSVG_MODES[svgMode].label}` : MODES[mode].label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    
                    <button 
  onClick={(e) => { e.stopPropagation(); setResult(null); if (!statsOpen) setStatsOpen(true); }} 
  disabled={loading} 
  className="text-sm text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors flex items-center gap-1.5 font-medium mr-2"
>
  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} 重新转换
</button>
<button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5" /> 转换新图片
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-6">
                  <div className="flex flex-col">
                    <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>
                    <div className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group"
                        style={{ aspectRatio: '16 / 9', contain: 'layout paint style' }} onClick={() => openViewer(assetUrl(result.originalUrl)!)}>
                      <img src={assetUrl(result.originalUrl)} alt="原图" decoding="async" className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>
                    </div>
                  </div>
                  <div className="flex flex-col">
                    <p className="text-sm text-[#f2f2f2]/50 mb-3">SVG</p>
                    <div className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group" style={{ aspectRatio: '16 / 9' }} onClick={() => openViewer(assetUrl(result.svgUrl)!, assetUrl(result.svgUrl)!)}>
                      <img src={assetUrl(result.svgUrl)}  
                        alt="SVG" 
                        decoding="async" 
                        
                        className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" 
                       onLoad={() => genProgress.close()} />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button onClick={handleDownloadSvg} disabled={downloading} className="btn-primary">
                    {downloading ? <><Loader2 className="w-4 h-4 animate-spin" /> 下载中</> : <><Download className="w-4 h-4" /> 下载 SVG</>}
                  </button>
                  <button
                    onClick={handleSaveClick}
                    disabled={saving || saved}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> 保存中</>
                    ) : saved ? (
                      <><Check className="w-4 h-4" /> 已保存</>
                    ) : (
                      <><Sparkles className="w-4 h-4" /> 保存到我的文件</>
                    )}
                  </button>
                </div>

                {savedMsg && (
                  <div className="mt-3 px-4 py-2 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-sm text-center">
                    {savedMsg}
                  </div>
                )}
                {error && <div className="mt-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">{error}</div>}
              </div>
              <div className={`hidden lg:flex absolute top-1/2 -translate-y-1/2 z-20 transition-all duration-300 ${statsOpen ? 'right-[300px] -mr-3' : 'right-0 -mr-3'}`}>
                  <button
                    onClick={() => setStatsOpen(!statsOpen)}
                    className="w-6 h-12 bg-[#15161a] border border-white/10 rounded-md flex items-center justify-center hover:bg-white/10 text-white/60 shadow-lg"
                    title={statsOpen ? "收起参数" : "展开参数"}
                  >
                    {statsOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>
                </div>

                {statsOpen && (
                  <div className="w-full lg:w-[300px] shrink-0 lg:sticky lg:top-24">
                    <ResultStats
                    result={result}
                    file={file}
                    engine={engine}
                    modeLabel={engine === 'supersvg' ? SUPERSVG_MODES[svgMode].label : MODES[mode].label}
                    inputInfo={null}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* 粒子进度条遮罩 */}
      {genProgress.visible && preview && (
        <div className="fixed inset-0 z-[200] bg-black/88 backdrop-blur-md flex flex-col items-center justify-center px-4">
          <div
            className="w-full max-w-[900px]"
            style={{ height: 'min(65vh, 600px)' }}
          >
            <ParticleProgress
              imageUrl={preview}
              progress={genProgress.progress}
              onRegatherComplete={handleRegatherComplete}
            />
          </div>
          <div className="mt-6 text-center">
            <p className="text-lg font-medium text-white mb-2">生成中... {Math.floor(genProgress.progress)}%</p>
            <p className="text-sm text-white/40 mb-4">
              {genProgress.progress > 90
                ? '正在生成最后细节，请稍候…'
                : engine === 'supersvg'
                  ? `SuperSVG · ${SUPERSVG_MODES[svgMode].label} · 预计 ${SUPERSVG_MODES[svgMode].estimate.replace('约 ', '')}`
                  : `${MODES[mode].label}模式 · 预计 ${MODES[mode].estimate.replace('约 ', '')}`}
            </p>
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/10 border border-white/15 text-white/80 hover:bg-white/15 transition-colors text-sm"
            >
              <StopCircle className="w-4 h-4" /> 终止转换
            </button>
          </div>
        </div>
      )}
      </>
      )}

      {tab === 'svg2png' && (
      <>
      <main className="min-h-[calc(100vh-64px)] py-6 px-4 md:py-12 md:px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-6xl mx-auto">
          <div className="text-center mb-6 md:mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-4">
              <FileImage className="w-4 h-4 text-[#f9cf00]" /> SVG 位图导出
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">SVG 转 PNG</h1>
            <p className="text-[#f2f2f2]/50">上传 SVG，导出为多倍分辨率位图</p>
          </div>

          <SvgToPngPanel initialSvgContent={initialSvgContent} initialName={initialSvgName} initialPreviewUrl={initialPreviewUrl} loadingInitialSvg={loadingInitialSvg} />
        </div>
      </main>
      </>
      )}

      {viewerSrc && <ImageViewer src={viewerSrc} alt="预览" downloadUrl={viewerDownload} onClose={() => setViewerSrc(null)} />}

      <SaveNameDialog
        open={dialogMode !== null}
        defaultName={
          result
            ? (result.originalUrl?.split('/').pop()?.replace(/\.[^.]+$/, '') || 'result') + '.svg'
            : 'result.svg'
        }
        title={dialogMode === 'save' ? '保存到我的文件' : '下载 SVG'}
        confirmText={dialogMode === 'save' ? '保存' : '下载'}
        onConfirm={handleDialogConfirm}
        onCancel={handleDialogCancel}
      />
    </>
  );
}
