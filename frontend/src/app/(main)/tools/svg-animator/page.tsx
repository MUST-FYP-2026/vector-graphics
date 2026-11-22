'use client';

/**
 * SVG 动效工坊（/tools/svg-animator）。
 *
 * 对应规划模块：二维动画（SVG 转动画 / 路径描边动画 / 关键帧微动效 / 动态 SVG 与视频导出）
 * 1. 支持内置多图层矢量预设、从「我的文件」导入 SVG 或本地上传 SVG
 * 2. 自动解析 SVG 矢量图层，支持单图层独立配置动效与「✨ 智能一键赋予动效」
 * 3. 提供 8 种核心矢量动效（路径描边生长、呼吸缩放、悬浮漂移、旋转轨道、钟摆摇晃、霓虹闪烁、弹性跳跃、流光色相）
 * 4. 支持时长、延迟、一键序列错峰（Stagger）、缓动曲线、循环方向、运动幅度与播放倍速实时调节
 * 5. 编译为标准内联 <style id="vg-anim-style">@keyframes ...</style> 的纯正动态 SVG，支持导出 SVG、录制导出 WebM 视频、保存到「我的文件」及一键发布社区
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
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Upload,
  FolderOpen,
  Download,
  Video,
  Save,
  Share2,
  Wand2,
  Layers,
  Sliders,
  Code2,
  Copy,
  Check,
  Eye,
  EyeOff,
  Loader2,
  X,
  Zap,
  Activity,
  Compass,
  Feather,
  Sun,
  RefreshCw,
} from 'lucide-react';

// ==================== 动效类型与预设定义 ====================

export type AnimType =
  | 'none'
  | 'draw'
  | 'pulse'
  | 'float'
  | 'spin'
  | 'swing'
  | 'glow'
  | 'bounce'
  | 'hue';

export type EasingType =
  | 'ease-in-out'
  | 'linear'
  | 'ease-out'
  | 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export type DirectionType = 'alternate' | 'normal' | 'once';

export interface LayerAnimConfig {
  type: AnimType;
  duration: number;    // 秒 (0.4 ~ 12)
  delay: number;       // 秒 (0 ~ 6)
  easing: EasingType;
  direction: DirectionType;
  intensity: number;   // 0.5 ~ 2.0
  strokeDashLen?: number;
}

export interface ParsedSvgLayer {
  id: string;          // data-anim-id
  tag: string;         // path / circle / rect / polygon / g / ...
  label: string;       // 图层可读名称
  color: string;       // 预览色值
  hasStroke: boolean;  // 是否带描边
}

export interface BuiltinAnimPreset {
  id: string;
  name: string;
  desc: string;
  svg: string;
  defaultConfigs: Record<string, Partial<LayerAnimConfig>>;
}

export const ANIM_PRESETS_META: Array<{
  type: AnimType;
  label: string;
  desc: string;
  badge: string;
}> = [
  { type: 'none',   label: '无动效',       desc: '保持静止状态',                   badge: '静止' },
  { type: 'draw',   label: '路径描边生长', desc: '线条沿矢量路径流光勾勒生长',     badge: '描边' },
  { type: 'pulse',  label: '呼吸脉冲缩放', desc: '中心柔和放大与收缩律动',         badge: '缩放' },
  { type: 'float',  label: '轻盈悬浮漂移', desc: '上下柔和浮动，营造空气感',       badge: '位移' },
  { type: 'spin',   label: '360° 环绕旋转', desc: '围绕元素中心连续或往复旋转',    badge: '旋转' },
  { type: 'swing',  label: '钟摆微幅摇曳', desc: '左右轻柔摆动，适合植物或挂件',   badge: '摇摆' },
  { type: 'glow',   label: '星光呼吸闪烁', desc: '透明度与明暗交替闪烁律动',       badge: '闪烁' },
  { type: 'bounce', label: '活力弹性跳跃', desc: '具有弹跳节奏的垂直跃动',         badge: '弹跳' },
  { type: 'hue',    label: '霓虹流光变色', desc: '全彩光谱色相平滑循环流转',       badge: '色彩' },
];

export const BUILTIN_SVG_SAMPLES: Array<{
  id: string;
  name: string;
  desc: string;
  svg: string;
  defaultConfigs: Record<string, Partial<LayerAnimConfig>>;
}> = [
  {
    id: 'cyber-core',
    name: '星际脉冲核心',
    desc: '科技六边形能量核 + 双层星环轨道 + 脉冲波束',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <radialGradient id="bg-cyber" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#172038"/>
      <stop offset="100%" stop-color="#090b12"/>
    </radialGradient>
    <linearGradient id="gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f9cf00"/>
      <stop offset="100%" stop-color="#ff6b00"/>
    </linearGradient>
    <linearGradient id="cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00f2fe"/>
      <stop offset="100%" stop-color="#4facfe"/>
    </linearGradient>
  </defs>
  <rect data-anim-id="layer-bg" data-label="深空背景底板" x="0" y="0" width="800" height="600" fill="url(#bg-cyber)"/>
  <circle data-anim-id="layer-outer-ring" data-label="外层星轨虚线环" cx="400" cy="300" r="220" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="18 12" opacity="0.55"/>
  <circle data-anim-id="layer-mid-ring" data-label="中层黄金能量环" cx="400" cy="300" r="170" fill="none" stroke="#f9cf00" stroke-width="3" stroke-dasharray="40 20 10 20" opacity="0.75"/>
  <path data-anim-id="layer-wave-left" data-label="左侧高频能量波" d="M 60 300 C 120 200, 180 400, 240 300 C 280 230, 310 350, 350 300" fill="none" stroke="url(#cyan-grad)" stroke-width="4" stroke-linecap="round"/>
  <path data-anim-id="layer-wave-right" data-label="右侧高频能量波" d="M 450 300 C 490 250, 520 370, 560 300 C 620 200, 680 400, 740 300" fill="none" stroke="url(#cyan-grad)" stroke-width="4" stroke-linecap="round"/>
  <polygon data-anim-id="layer-hex-outer" data-label="六边形护盾外框" points="400,160 521,230 521,370 400,440 279,370 279,230" fill="rgba(56,189,248,0.08)" stroke="#38bdf8" stroke-width="4" stroke-linejoin="round"/>
  <polygon data-anim-id="layer-hex-inner" data-label="黄金六边形晶核" points="400,205 482,252 482,348 400,395 318,348 318,252" fill="url(#gold-grad)" stroke="#fff3b0" stroke-width="3" opacity="0.92"/>
  <circle data-anim-id="layer-core-dot" data-label="中心高能奇点" cx="400" cy="300" r="34" fill="#ffffff"/>
  <circle data-anim-id="layer-stars-1" data-label="左上伴星节点" cx="190" cy="140" r="8" fill="#f9cf00"/>
  <circle data-anim-id="layer-stars-2" data-label="右下伴星节点" cx="620" cy="450" r="10" fill="#38bdf8"/>
  <circle data-anim-id="layer-stars-3" data-label="右上伴星节点" cx="610" cy="130" r="6" fill="#f472b6"/>
</svg>`,
    defaultConfigs: {
      'layer-outer-ring': { type: 'spin', duration: 10, direction: 'normal', easing: 'linear', intensity: 1 },
      'layer-mid-ring':   { type: 'spin', duration: 7, direction: 'alternate', easing: 'ease-in-out', intensity: 1.2 },
      'layer-wave-left':  { type: 'draw', duration: 2.4, direction: 'alternate', easing: 'ease-in-out', intensity: 1 },
      'layer-wave-right': { type: 'draw', duration: 2.4, delay: 0.4, direction: 'alternate', easing: 'ease-in-out', intensity: 1 },
      'layer-hex-outer':  { type: 'draw', duration: 3.2, direction: 'alternate', easing: 'ease-in-out', intensity: 1 },
      'layer-hex-inner':  { type: 'pulse', duration: 2.0, direction: 'alternate', easing: 'ease-in-out', intensity: 1.2 },
      'layer-core-dot':   { type: 'glow', duration: 1.5, direction: 'alternate', easing: 'ease-in-out', intensity: 1.4 },
      'layer-stars-1':    { type: 'float', duration: 2.8, direction: 'alternate', easing: 'ease-in-out', intensity: 1.2 },
      'layer-stars-2':    { type: 'float', duration: 3.2, delay: 0.6, direction: 'alternate', easing: 'ease-in-out', intensity: 1.3 },
      'layer-stars-3':    { type: 'glow', duration: 1.8, delay: 0.3, direction: 'alternate', easing: 'ease-in-out', intensity: 1.5 },
    },
  },
  {
    id: 'aurora-sunrise',
    name: '极光山谷与热气球',
    desc: '日出金辉脉动 + 流云漫游 + 双热气球升空律动 + 溪流描边',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="55%" stop-color="#4c1d95"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <rect data-anim-id="sky-bg" data-label="暮色天幕" width="800" height="600" fill="url(#sky-grad)"/>
  <circle data-anim-id="sun-halo" data-label="日出外层光晕" cx="400" cy="340" r="135" fill="#fbbf24" opacity="0.22"/>
  <circle data-anim-id="sun-core" data-label="初升烈日" cx="400" cy="340" r="85" fill="#fde047" opacity="0.9"/>
  <path data-anim-id="aurora-ribbon" data-label="极光流彩丝带" d="M 40 130 Q 220 50, 400 130 T 760 110" fill="none" stroke="#34d399" stroke-width="8" stroke-linecap="round" opacity="0.75"/>
  <path data-anim-id="cloud-left" data-label="左侧浮云" d="M 110 210 Q 130 185 160 195 Q 190 175 220 200 Q 245 205 235 225 L 105 225 Z" fill="#ffffff" opacity="0.65"/>
  <path data-anim-id="cloud-right" data-label="右侧流云" d="M 540 170 Q 565 145 595 155 Q 625 135 655 160 Q 680 165 670 185 L 535 185 Z" fill="#ffffff" opacity="0.55"/>
  <polygon data-anim-id="mountain-far" data-label="远景层峦" points="0,600 0,410 190,290 390,420 590,275 800,395 800,600" fill="#311042"/>
  <polygon data-anim-id="mountain-near" data-label="近景山脊" points="0,600 0,465 260,355 510,480 690,375 800,450 800,600" fill="#190826"/>
  <path data-anim-id="river-stream" data-label="山谷流光溪流" d="M 390 460 Q 340 510, 420 550 T 360 600" fill="none" stroke="#fcd34d" stroke-width="5" stroke-linecap="round"/>
  <g data-anim-id="balloon-main" data-label="主热气球">
    <circle cx="260" cy="215" r="42" fill="#f43f5e" stroke="#fecdd3" stroke-width="2.5"/>
    <path d="M 245 254 L 275 254 L 268 274 L 252 274 Z" fill="#fbbf24"/>
  </g>
  <g data-anim-id="balloon-sub" data-label="远景小热气球">
    <circle cx="545" cy="255" r="26" fill="#38bdf8" stroke="#bae6fd" stroke-width="2"/>
    <rect x="537" y="280" width="16" height="11" rx="2" fill="#f59e0b"/>
  </g>
</svg>`,
    defaultConfigs: {
      'sun-halo':      { type: 'pulse', duration: 3.0, direction: 'alternate', easing: 'ease-in-out', intensity: 1.4 },
      'sun-core':      { type: 'pulse', duration: 3.0, delay: 0.3, direction: 'alternate', easing: 'ease-in-out', intensity: 1.0 },
      'aurora-ribbon': { type: 'draw', duration: 3.6, direction: 'alternate', easing: 'ease-in-out', intensity: 1.0 },
      'cloud-left':    { type: 'float', duration: 4.0, direction: 'alternate', easing: 'ease-in-out', intensity: 1.2 },
      'cloud-right':   { type: 'float', duration: 4.5, delay: 0.8, direction: 'alternate', easing: 'ease-in-out', intensity: 1.2 },
      'river-stream':  { type: 'draw', duration: 2.2, direction: 'alternate', easing: 'ease-in-out', intensity: 1.0 },
      'balloon-main':  { type: 'float', duration: 3.2, direction: 'alternate', easing: 'ease-in-out', intensity: 1.5 },
      'balloon-sub':   { type: 'float', duration: 3.8, delay: 0.6, direction: 'alternate', easing: 'ease-in-out', intensity: 1.2 },
    },
  },
  {
    id: 'neon-symphony',
    name: '霓虹几何律动',
    desc: '多轨流体曲线描边 + 旋转四芒星 + 霓虹色相流转',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <rect data-anim-id="neon-bg" data-label="暗夜底板" width="800" height="600" fill="#0b0c14"/>
  <path data-anim-id="neon-curve-1" data-label="霓虹青流体曲线" d="M 50 450 C 200 100, 350 520, 500 220 C 600 40, 700 380, 760 150" fill="none" stroke="#00f5d4" stroke-width="6" stroke-linecap="round"/>
  <path data-anim-id="neon-curve-2" data-label="霓虹粉流体曲线" d="M 40 180 C 180 480, 340 80, 510 380 C 630 520, 710 160, 760 420" fill="none" stroke="#f72585" stroke-width="6" stroke-linecap="round"/>
  <path data-anim-id="neon-curve-3" data-label="黄金光轨曲线" d="M 60 300 Q 230 120, 400 300 T 740 300" fill="none" stroke="#f9cf00" stroke-width="4" stroke-linecap="round"/>
  <polygon data-anim-id="neon-star" data-label="中心旋转八角星" points="400,175 432,268 525,300 432,332 400,425 368,332 275,300 368,268" fill="#f9cf00" stroke="#ffffff" stroke-width="3"/>
  <circle data-anim-id="neon-orb-left" data-label="左侧能量球" cx="180" cy="300" r="36" fill="#7209b7" stroke="#b5179e" stroke-width="4"/>
  <circle data-anim-id="neon-orb-right" data-label="右侧能量球" cx="620" cy="300" r="36" fill="#3a86ff" stroke="#00f5d4" stroke-width="4"/>
</svg>`,
    defaultConfigs: {
      'neon-curve-1':  { type: 'draw', duration: 2.8, direction: 'alternate', easing: 'ease-in-out', intensity: 1.0 },
      'neon-curve-2':  { type: 'draw', duration: 2.8, delay: 0.4, direction: 'alternate', easing: 'ease-in-out', intensity: 1.0 },
      'neon-curve-3':  { type: 'draw', duration: 2.2, delay: 0.8, direction: 'alternate', easing: 'ease-in-out', intensity: 1.0 },
      'neon-star':     { type: 'spin', duration: 6.0, direction: 'normal', easing: 'linear', intensity: 1.0 },
      'neon-orb-left': { type: 'bounce', duration: 1.8, direction: 'alternate', easing: 'ease-in-out', intensity: 1.3 },
      'neon-orb-right':{ type: 'hue', duration: 4.0, direction: 'normal', easing: 'linear', intensity: 1.0 },
    },
  },
];

// ==================== 工具函数：解析 SVG 图层与注入内联 CSS 动画 ====================

const ANIMATABLE_TAGS = new Set([
  'path', 'circle', 'rect', 'ellipse', 'polygon', 'polyline', 'line', 'g', 'text',
]);

/**
 * 为导入的原始 SVG 自动分配稳定的 `data-anim-id`，并提取可动效图层列表。
 */
function normalizeAndParseSvg(rawSvg: string): {
  normalizedSvg: string;
  layers: ParsedSvgLayer[];
} {
  if (typeof window === 'undefined' || !rawSvg.trim()) {
    return { normalizedSvg: rawSvg, layers: [] };
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return { normalizedSvg: rawSvg, layers: [] };

    // 移除旧的动效样式块
    const oldStyle = svgEl.querySelector('#vg-anim-style');
    if (oldStyle) oldStyle.remove();

    // 确保有 viewBox
    if (!svgEl.getAttribute('viewBox')) {
      const w = parseFloat(svgEl.getAttribute('width') || '800') || 800;
      const h = parseFloat(svgEl.getAttribute('height') || '600') || 600;
      svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
    }

    const layers: ParsedSvgLayer[] = [];
    let counter = 1;

    const tagNameCn: Record<string, string> = {
      path: '路径曲线',
      circle: '圆形',
      rect: '矩形',
      ellipse: '椭圆',
      polygon: '多边形',
      polyline: '折线',
      line: '直线',
      g: '组合图层',
      text: '文字',
    };

    const children = Array.from(svgEl.querySelectorAll('*'));
    for (const el of children) {
      const tag = el.tagName.toLowerCase();
      if (!ANIMATABLE_TAGS.has(tag)) continue;
      // 跳过 defs 内部元素
      if (el.closest('defs') || el.closest('clipPath') || el.closest('mask')) continue;
      // 如果父元素是带 data-anim-id 的 <g> 且自身没有显式 data-anim-id，避免重复拆分组合内部零件
      const parentG = el.parentElement?.closest('g[data-anim-id]');
      if (parentG && !el.hasAttribute('data-anim-id')) continue;
      // 对于普通 <g>，仅当它带有 data-anim-id 或直接位于根 svg 下且子元素较少时才作为独立层
      if (tag === 'g' && !el.hasAttribute('data-anim-id')) continue;

      let animId = el.getAttribute('data-anim-id') || el.getAttribute('id') || '';
      if (!animId || doc.querySelectorAll(`[data-anim-id="${animId}"]`).length > 1) {
        animId = `vg-layer-${counter}`;
      }
      el.setAttribute('data-anim-id', animId);

      const customLabel = el.getAttribute('data-label') || el.getAttribute('id');
      const label = customLabel
        ? `${customLabel}`
        : `${tagNameCn[tag] || tag} #${counter}`;

      const fill = el.getAttribute('fill');
      const stroke = el.getAttribute('stroke');
      const color =
        stroke && stroke !== 'none' && !stroke.startsWith('url(')
          ? stroke
          : fill && fill !== 'none' && !fill.startsWith('url(')
          ? fill
          : '#f9cf00';

      const hasStroke = Boolean(
        (stroke && stroke !== 'none') ||
          tag === 'path' ||
          tag === 'line' ||
          tag === 'polyline' ||
          tag === 'polygon' ||
          tag === 'circle'
      );

      layers.push({
        id: animId,
        tag,
        label,
        color,
        hasStroke,
      });
      counter++;
      if (layers.length >= 120) break; // 保护上限，防止超大图层卡顿
    }

    const serializer = new XMLSerializer();
    return {
      normalizedSvg: serializer.serializeToString(svgEl),
      layers,
    };
  } catch {
    return { normalizedSvg: rawSvg, layers: [] };
  }
}

/**
 * 根据基础 SVG 和各图层动效配置，生成注入了 `<style id="vg-anim-style">` 的完整动态 SVG 字符串。
 */
function buildAnimatedSvgString(
  baseSvg: string,
  configs: Record<string, LayerAnimConfig>,
  speedMultiplier = 1,
  paused = false
): string {
  if (typeof window === 'undefined' || !baseSvg.trim()) return baseSvg;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(baseSvg, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl) return baseSvg;

    const oldStyle = svgEl.querySelector('#vg-anim-style');
    if (oldStyle) oldStyle.remove();

    const activeEntries = Object.entries(configs).filter(
      ([, cfg]) => cfg && cfg.type && cfg.type !== 'none'
    );
    if (activeEntries.length === 0) {
      return new XMLSerializer().serializeToString(svgEl);
    }

    const rules: string[] = [
      `/* Generated by Vector Graphics SVG Animator */`,
      `[data-anim-id] { transform-box: fill-box; transform-origin: center; }`,
    ];

    activeEntries.forEach(([layerId, cfg], idx) => {
      const targetEl = svgEl.querySelector(`[data-anim-id="${layerId}"]`);
      if (!targetEl) return;

      const safeKey = `vg_kf_${idx}_${layerId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      const dur = Math.max(0.2, +(cfg.duration / Math.max(0.25, speedMultiplier)).toFixed(2));
      const delay = +(cfg.delay / Math.max(0.25, speedMultiplier)).toFixed(2);
      const iterCount = cfg.direction === 'once' ? '1' : 'infinite';
      const dir = cfg.direction === 'alternate' ? 'alternate' : 'normal';
      const fillMode = 'both';
      const playState = paused ? 'paused' : 'running';
      const k = cfg.intensity || 1;

      if (cfg.type === 'draw') {
        const dashLen = cfg.strokeDashLen || 1200;
        // 如果原图形没有描边，自动补上精致描边以便观察描边生长效果
        if (!targetEl.getAttribute('stroke') || targetEl.getAttribute('stroke') === 'none') {
          const fillAttr = targetEl.getAttribute('fill');
          targetEl.setAttribute(
            'stroke',
            fillAttr && fillAttr !== 'none' && !fillAttr.startsWith('url(') ? fillAttr : '#f9cf00'
          );
          if (!targetEl.getAttribute('stroke-width')) {
            targetEl.setAttribute('stroke-width', '3');
          }
        }
        rules.push(
          `@keyframes ${safeKey} { 0% { stroke-dashoffset: ${dashLen}; opacity: 0.35; } 100% { stroke-dashoffset: 0; opacity: 1; } }`,
          `[data-anim-id="${layerId}"] { stroke-dasharray: ${dashLen}; animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'pulse') {
        const sMin = +(1 - 0.08 * k).toFixed(3);
        const sMax = +(1 + 0.14 * k).toFixed(3);
        rules.push(
          `@keyframes ${safeKey} { 0% { transform: scale(${sMin}); } 100% { transform: scale(${sMax}); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'float') {
        const dy = Math.round(16 * k);
        rules.push(
          `@keyframes ${safeKey} { 0% { transform: translateY(${dy}px); } 100% { transform: translateY(-${dy}px); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'spin') {
        const deg = Math.round(360 * k);
        rules.push(
          `@keyframes ${safeKey} { 0% { transform: rotate(0deg); } 100% { transform: rotate(${deg}deg); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'swing') {
        const deg = Math.round(14 * k);
        rules.push(
          `@keyframes ${safeKey} { 0% { transform: rotate(-${deg}deg); } 100% { transform: rotate(${deg}deg); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'glow') {
        const minOp = Math.max(0.1, +(0.35 / k).toFixed(2));
        rules.push(
          `@keyframes ${safeKey} { 0% { opacity: ${minOp}; filter: brightness(0.85); } 100% { opacity: 1; filter: brightness(${+(1 + 0.35 * k).toFixed(2)}); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'bounce') {
        const jump = Math.round(24 * k);
        rules.push(
          `@keyframes ${safeKey} { 0%, 100% { transform: translateY(0) scaleY(1); } 45% { transform: translateY(-${jump}px) scaleY(1.05); } 85% { transform: translateY(2px) scaleY(0.95); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      } else if (cfg.type === 'hue') {
        rules.push(
          `@keyframes ${safeKey} { 0% { filter: hue-rotate(0deg); } 100% { filter: hue-rotate(360deg); } }`,
          `[data-anim-id="${layerId}"] { animation: ${safeKey} ${dur}s ${cfg.easing} ${delay}s ${iterCount} ${dir} ${fillMode}; animation-play-state: ${playState}; }`
        );
      }
    });

    const styleEl = doc.createElementNS('http://www.w3.org/2000/svg', 'style');
    styleEl.setAttribute('id', 'vg-anim-style');
    styleEl.textContent = '\n' + rules.join('\n') + '\n';
    svgEl.insertBefore(styleEl, svgEl.firstChild);

    return new XMLSerializer().serializeToString(svgEl);
  } catch {
    return baseSvg;
  }
}

export default function SvgAnimatorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b0c10] text-white flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#f9cf00]" />
        </div>
      }
    >
      <SvgAnimatorWorkspace />
    </Suspense>
  );
}

function SvgAnimatorWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();

  // 当前基础 SVG（已规范化 data-anim-id）与解析出的图层
  const [artworkTitle, setArtworkTitle] = useState<string>(BUILTIN_SVG_SAMPLES[0].name);
  const [baseSvg, setBaseSvg] = useState<string>('');
  const [layers, setLayers] = useState<ParsedSvgLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [animConfigs, setAnimConfigs] = useState<Record<string, LayerAnimConfig>>({});

  // 播放控制状态
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [replayKey, setReplayKey] = useState(0);
  const [canvasBg, setCanvasBg] = useState<'dark' | 'grid' | 'light'>('dark');

  // 弹窗与抽屉状态
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showMyFilesModal, setShowMyFilesModal] = useState(false);
  const [myFiles, setMyFiles] = useState<FileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  // 保存 / 导出状态
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [recordingVideo, setRecordingVideo] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultConfigForLayer = useCallback(
    (overrides?: Partial<LayerAnimConfig>): LayerAnimConfig => ({
      type: 'none',
      duration: 2.5,
      delay: 0,
      easing: 'ease-in-out',
      direction: 'alternate',
      intensity: 1.0,
      ...overrides,
    }),
    []
  );

  /**
   * 载入一段 SVG 文本并初始化图层动效配置
   */
  const loadSvgContent = useCallback(
    (
      rawSvg: string,
      title: string,
      presetDefaults?: Record<string, Partial<LayerAnimConfig>>
    ) => {
      const { normalizedSvg, layers: parsed } = normalizeAndParseSvg(rawSvg);
      setBaseSvg(normalizedSvg);
      setLayers(parsed);
      setArtworkTitle(title);

      const nextConfigs: Record<string, LayerAnimConfig> = {};
      parsed.forEach((layer) => {
        nextConfigs[layer.id] = defaultConfigForLayer(presetDefaults?.[layer.id]);
      });
      setAnimConfigs(nextConfigs);

      // 默认选中第一个带动画的图层，或列表第一个非背景图层
      const firstAnimated = parsed.find((l) => presetDefaults?.[l.id]?.type && presetDefaults[l.id]?.type !== 'none');
      const firstNonBg = parsed.find((l) => !l.id.includes('bg')) || parsed[0];
      setSelectedLayerId(firstAnimated?.id || firstNonBg?.id || null);
      setReplayKey((k) => k + 1);
    },
    [defaultConfigForLayer]
  );

  // 初始化：优先加载 URL 参数 fileUrl，否则加载内置预设 1
  useEffect(() => {
    const fileUrl = searchParams.get('fileUrl');
    const nameParam = searchParams.get('name');
    if (fileUrl) {
      fetch(assetUrl(fileUrl))
        .then((r) => r.text())
        .then((svgText) => {
          if (svgText.includes('<svg')) {
            loadSvgContent(svgText, nameParam || '导入的矢量图形');
          } else {
            const sample = BUILTIN_SVG_SAMPLES[0];
            loadSvgContent(sample.svg, sample.name, sample.defaultConfigs);
          }
        })
        .catch(() => {
          const sample = BUILTIN_SVG_SAMPLES[0];
          loadSvgContent(sample.svg, sample.name, sample.defaultConfigs);
        });
    } else {
      const sample = BUILTIN_SVG_SAMPLES[0];
      loadSvgContent(sample.svg, sample.name, sample.defaultConfigs);
    }
  }, [searchParams, loadSvgContent]);

  // 合成实时预览与导出的动态 SVG 字符串
  const animatedSvgString = useMemo(
    () => buildAnimatedSvgString(baseSvg, animConfigs, speedMultiplier, !isPlaying),
    [baseSvg, animConfigs, speedMultiplier, isPlaying]
  );

  // 用于正式导出/保存的标准 1x 倍速且运行态的动态 SVG 字符串
  const exportableAnimatedSvgString = useMemo(
    () => buildAnimatedSvgString(baseSvg, animConfigs, 1, false),
    [baseSvg, animConfigs]
  );

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) || null,
    [layers, selectedLayerId]
  );

  const selectedConfig: LayerAnimConfig = useMemo(() => {
    if (!selectedLayerId) return defaultConfigForLayer();
    return animConfigs[selectedLayerId] || defaultConfigForLayer();
  }, [selectedLayerId, animConfigs, defaultConfigForLayer]);

  const activeAnimCount = useMemo(
    () => Object.values(animConfigs).filter((c) => c && c.type !== 'none').length,
    [animConfigs]
  );

  // 更新当前选中图层的动效配置
  const updateSelectedConfig = (patch: Partial<LayerAnimConfig>) => {
    if (!selectedLayerId) return;
    setAnimConfigs((prev) => ({
      ...prev,
      [selectedLayerId]: {
        ...(prev[selectedLayerId] || defaultConfigForLayer()),
        ...patch,
      },
    }));
  };

  /**
   * ✨ 智能一键赋予动效：根据图层标签类型与次序自动编排交响式微动效
   */
  const handleAutoOrchestrate = () => {
    if (layers.length === 0) return;
    const next: Record<string, LayerAnimConfig> = {};
    let staggerIdx = 0;

    layers.forEach((layer, idx) => {
      // 跳过明显的铺底背景矩形
      if (
        idx === 0 &&
        layer.tag === 'rect' &&
        (layer.id.includes('bg') || layer.label.includes('背景') || layer.label.includes('底板'))
      ) {
        next[layer.id] = defaultConfigForLayer({ type: 'none' });
        return;
      }

      const delay = +((staggerIdx % 6) * 0.25).toFixed(2);
      staggerIdx++;

      if (layer.tag === 'path' || layer.tag === 'polyline' || layer.tag === 'line') {
        next[layer.id] = defaultConfigForLayer({
          type: 'draw',
          duration: 2.6,
          delay,
          easing: 'ease-in-out',
          direction: 'alternate',
          intensity: 1.0,
        });
      } else if (layer.tag === 'circle' || layer.tag === 'ellipse') {
        next[layer.id] = defaultConfigForLayer({
          type: staggerIdx % 2 === 0 ? 'pulse' : 'float',
          duration: 2.4,
          delay,
          easing: 'ease-in-out',
          direction: 'alternate',
          intensity: 1.2,
        });
      } else if (layer.tag === 'polygon') {
        next[layer.id] = defaultConfigForLayer({
          type: staggerIdx % 2 === 0 ? 'spin' : 'pulse',
          duration: staggerIdx % 2 === 0 ? 8.0 : 2.5,
          delay,
          easing: staggerIdx % 2 === 0 ? 'linear' : 'ease-in-out',
          direction: staggerIdx % 2 === 0 ? 'normal' : 'alternate',
          intensity: 1.0,
        });
      } else {
        next[layer.id] = defaultConfigForLayer({
          type: 'float',
          duration: 3.0,
          delay,
          easing: 'ease-in-out',
          direction: 'alternate',
          intensity: 1.1,
        });
      }
    });

    setAnimConfigs(next);
    setIsPlaying(true);
    setReplayKey((k) => k + 1);
    toast.success(`已智能为 ${staggerIdx} 个矢量图层编排动态效果`);
  };

  /**
   * 一键为所有已启用动效的图层设置序列错峰延迟（Stagger）
   */
  const handleApplyStagger = () => {
    let idx = 0;
    setAnimConfigs((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((id) => {
        if (next[id] && next[id].type !== 'none') {
          next[id] = {
            ...next[id],
            delay: +(idx * 0.22).toFixed(2),
          };
          idx++;
        }
      });
      return next;
    });
    setReplayKey((k) => k + 1);
    toast.success('已按图层顺序应用 0.22s 阶梯错峰延迟');
  };

  /**
   * 清空所有图层的动效
   */
  const handleClearAllAnims = () => {
    const next: Record<string, LayerAnimConfig> = {};
    layers.forEach((l) => {
      next[l.id] = defaultConfigForLayer({ type: 'none' });
    });
    setAnimConfigs(next);
    toast.info('已清空全部图层动效');
  };

  // 本地上传 SVG
  const handleLocalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg')) {
      toast.error('请上传 .svg 格式的矢量文件');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (!text.includes('<svg')) {
        toast.error('无效的 SVG 文件内容');
        return;
      }
      const cleanName = file.name.replace(/\.svg$/i, '');
      loadSvgContent(text, cleanName);
      toast.success(`已载入「${file.name}」，可点击「智能一键赋予动效」快速体验`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // 打开「我的文件」选择弹窗
  const handleOpenMyFiles = async () => {
    if (!user) {
      toast.error('请先登录后再从「我的文件」导入');
      router.push('/login');
      return;
    }
    setShowMyFilesModal(true);
    setLoadingFiles(true);
    try {
      const items = await getMyFiles();
      const svgItems = (items || []).filter(
        (f: FileItem) => f.format?.toUpperCase() === 'SVG' || f.svgUrl?.toLowerCase().endsWith('.svg')
      );
      setMyFiles(svgItems);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载我的文件失败');
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleSelectMyFile = async (item: FileItem) => {
    const targetUrl = item.svgUrl || item.originalUrl;
    if (!targetUrl) return;
    try {
      const res = await fetch(assetUrl(targetUrl));
      const svgText = await res.text();
      loadSvgContent(svgText, item.name.replace(/\.svg$/i, ''));
      setShowMyFilesModal(false);
      toast.success(`已导入「${item.name}」`);
    } catch {
      toast.error('读取 SVG 文件失败');
    }
  };

  // 下载动态 .svg 文件
  const handleDownloadSvg = () => {
    const blob = new Blob([exportableAnimatedSvgString], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artworkTitle || 'animated'}-motion.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('已导出内联动态 SVG 文件（浏览器打开即可播放）');
  };

  // 录制导出 WebM 视频（3秒循环采样）
  const handleRecordWebm = async () => {
    if (recordingVideo) return;
    setRecordingVideo(true);
    toast.info('正在录制 3 秒高清动态矢量视频，请稍候...');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof MediaRecorder === 'undefined') {
        throw new Error('当前浏览器不支持 MediaRecorder 视频录制');
      }

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const blobUrl = URL.createObjectURL(
        new Blob([exportableAnimatedSvgString], { type: 'image/svg+xml;charset=utf-8' })
      );
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('SVG 渲染加载失败'));
        img.src = blobUrl;
      });

      recorder.start();
      const start = performance.now();
      const durationMs = 3000;

      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          const elapsed = now - start;
          ctx.fillStyle = '#0b0c14';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          if (elapsed < durationMs) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });

      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
        recorder.stop();
      });
      URL.revokeObjectURL(blobUrl);

      const videoBlob = new Blob(chunks, { type: mimeType });
      const downloadUrl = URL.createObjectURL(videoBlob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${artworkTitle || 'animated'}-motion.webm`;
      a.click();
      URL.revokeObjectURL(downloadUrl);
      toast.success('已导出高清 WebM 动效视频');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '录制视频失败');
    } finally {
      setRecordingVideo(false);
    }
  };

  // 保存到「我的文件」
  const handleSaveToMyFiles = async () => {
    if (!user) {
      toast.error('请先登录后再保存文件');
      router.push('/login');
      return;
    }
    setSaving(true);
    try {
      const fileName = `${artworkTitle || '动态矢量'}-motion.svg`;
      await saveSvg(exportableAnimatedSvgString, fileName);
      toast.success('已保存动态 SVG 至「我的文件」');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 一键保存并发布到社区
  const handlePublishToCommunity = async () => {
    if (!user) {
      toast.error('请先登录后再发布作品');
      router.push('/login');
      return;
    }
    setPublishing(true);
    try {
      const fileName = `${artworkTitle || '动态矢量'}-motion.svg`;
      const saved = await saveSvg(exportableAnimatedSvgString, fileName);
      toast.success('已生成动态 SVG，正在前往社区发布页...');
      router.push(
        `/community/publish?fileId=${saved.id}&title=${encodeURIComponent(
          artworkTitle + '（SVG 动效）'
        )}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '准备发布失败');
    } finally {
      setPublishing(false);
    }
  };

  // 画布内点击元素直接联动选中图层
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element | null;
    if (!target) return;
    const animNode = target.closest('[data-anim-id]');
    if (animNode) {
      const id = animNode.getAttribute('data-anim-id');
      if (id && layers.some((l) => l.id === id)) {
        setSelectedLayerId(id);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0c10] text-white flex flex-col">
      <Header />

      {/* 顶部专业工具栏 */}
      <div className="border-b border-white/10 bg-[#111319]/90 backdrop-blur-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#f9cf00]/15 border border-[#f9cf00]/40 flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#f9cf00]" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white flex items-center gap-2">
                SVG 动效工坊
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#f9cf00]/15 text-[#f9cf00] border border-[#f9cf00]/30">
                  2D 矢量关键帧引擎
                </span>
              </h1>
              <p className="text-[11px] text-white/45">
                为静态 SVG 图层赋予路径描边生长、呼吸脉冲、悬浮与旋转微动效，导出纯正内联动态 SVG
              </p>
            </div>
          </div>

          <div className="h-5 w-px bg-white/10 mx-1 hidden sm:block" />

          {/* 内置预设切换 */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-white/45 hidden lg:inline">内置范例：</span>
            {BUILTIN_SVG_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                onClick={() => loadSvgContent(sample.svg, sample.name, sample.defaultConfigs)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                  artworkTitle === sample.name
                    ? 'bg-[#f9cf00]/20 text-[#f9cf00] border-[#f9cf00]/50'
                    : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/10'
                }`}
              >
                {sample.name}
              </button>
            ))}
          </div>
        </div>

        {/* 右侧：导入、智能编排、导出与发布 */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            onChange={handleLocalUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/85 flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#f9cf00]" />
            本地 SVG
          </button>

          <button
            onClick={handleOpenMyFiles}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/85 flex items-center gap-1.5 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
            从我的文件导入
          </button>

          <button
            onClick={handleAutoOrchestrate}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#f9cf00]/25 to-amber-500/25 hover:from-[#f9cf00]/35 hover:to-amber-500/35 border border-[#f9cf00]/50 text-xs font-semibold text-[#f9cf00] flex items-center gap-1.5 transition-all"
          >
            <Wand2 className="w-3.5 h-3.5" />
            智能一键赋予动效
          </button>

          <button
            onClick={() => setShowCodeModal(true)}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 flex items-center gap-1.5 transition-colors"
          >
            <Code2 className="w-3.5 h-3.5 text-emerald-400" />
            动态 SVG 源码
          </button>

          <button
            onClick={handleDownloadSvg}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#f9cf00]" />
            导出动态 SVG
          </button>

          <button
            onClick={handleRecordWebm}
            disabled={recordingVideo}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            {recordingVideo ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
            ) : (
              <Video className="w-3.5 h-3.5 text-rose-400" />
            )}
            {recordingVideo ? '录制中...' : '导出 WebM'}
          </button>

          <button
            onClick={handleSaveToMyFiles}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            存至我的文件
          </button>

          <button
            onClick={handlePublishToCommunity}
            disabled={publishing}
            className="px-3.5 py-1.5 rounded-lg bg-[#f9cf00] hover:bg-[#ffe033] text-black text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
            发布到社区
          </button>
        </div>
      </div>

      {/* 主体三栏工作区：左侧图层动效列表 + 中间实时预览画布 + 右侧关键帧参数检查器 */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-120px)]">
        {/* 左侧：矢量图层列表（3列） */}
        <aside className="lg:col-span-3 border-r border-white/10 bg-[#101218] flex flex-col max-h-[calc(100vh-120px)]">
          <div className="p-3.5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#f9cf00]" />
              <span className="text-xs font-semibold text-white">
                矢量图层轨道 ({layers.length})
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#f9cf00]/15 text-[#f9cf00] text-[10px] font-mono">
                {activeAnimCount} 动效中
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleApplyStagger}
                className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-white/75 border border-white/10"
                title="按顺序为所有动效图层设置 0.22s 阶梯错峰延迟"
              >
                错峰延迟
              </button>
              <button
                onClick={handleClearAllAnims}
                className="px-2 py-1 rounded bg-white/5 hover:bg-rose-500/15 hover:text-rose-300 text-[11px] text-white/50 border border-white/10"
                title="清空所有图层的动效"
              >
                清空
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {layers.map((layer) => {
              const cfg = animConfigs[layer.id];
              const isSelected = selectedLayerId === layer.id;
              const animMeta = ANIM_PRESETS_META.find((m) => m.type === (cfg?.type || 'none'));
              const hasAnim = cfg && cfg.type !== 'none';

              return (
                <button
                  key={layer.id}
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-white shadow-lg'
                      : 'bg-white/[0.02] border-white/5 text-white/75 hover:bg-white/[0.05] hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                      style={{ backgroundColor: layer.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">{layer.label}</div>
                      <div className="text-[10px] text-white/40 font-mono">
                        &lt;{layer.tag}&gt; {hasAnim ? `· ${cfg.duration}s` : ''}
                        {hasAnim && cfg.delay > 0 ? ` (+${cfg.delay}s)` : ''}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 border ${
                      hasAnim
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-white/5 text-white/35 border-white/10'
                    }`}
                  >
                    {animMeta?.badge || '静止'}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* 中间：实时动态 SVG 舞台与时间轴控制栏（5列） */}
        <section className="lg:col-span-5 flex flex-col bg-[#0b0c10] relative">
          {/* 顶部作品名称与背景切换 */}
          <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="text-white/45">画布名称：</span>
              <input
                type="text"
                value={artworkTitle}
                onChange={(e) => setArtworkTitle(e.target.value)}
                className="px-2.5 py-1 rounded bg-white/5 border border-white/10 text-xs text-white outline-none focus:border-[#f9cf00]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-white/40">底色：</span>
              {(
                [
                  { key: 'dark', label: '暗夜' },
                  { key: 'grid', label: '透明网格' },
                  { key: 'light', label: '浅色' },
                ] as const
              ).map((b) => (
                <button
                  key={b.key}
                  onClick={() => setCanvasBg(b.key)}
                  className={`px-2 py-1 rounded text-[11px] border ${
                    canvasBg === b.key
                      ? 'bg-[#f9cf00]/20 text-[#f9cf00] border-[#f9cf00]/40'
                      : 'bg-white/5 text-white/60 border-white/10'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* 舞台中心区 */}
          <div
            onClick={handleCanvasClick}
            className={`flex-1 flex items-center justify-center p-6 overflow-hidden cursor-pointer select-none ${
              canvasBg === 'light'
                ? 'bg-slate-100'
                : canvasBg === 'grid'
                ? 'bg-[#12141c] bg-[radial-gradient(#ffffff18_1px,transparent_1px)] [background-size:16px_16px]'
                : 'bg-[#090a0f]'
            }`}
          >
            <div
              key={replayKey}
              className="w-full max-w-[680px] aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl border border-white/10 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-full"
              dangerouslySetInnerHTML={{ __html: animatedSvgString }}
            />
          </div>

          {/* 底部播放与倍速控制栏 */}
          <div className="px-5 py-3 border-t border-white/10 bg-[#111319] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="px-3.5 py-1.5 rounded-xl bg-[#f9cf00] hover:bg-[#ffe033] text-black text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? '暂停预览' : '继续播放'}
              </button>

              <button
                onClick={() => {
                  setIsPlaying(true);
                  setReplayKey((k) => k + 1);
                }}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/80 flex items-center gap-1.5"
                title="从头重新触发所有动画周期"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重播周期
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-white/45">预览倍速：</span>
              {[0.5, 1, 1.5, 2].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setSpeedMultiplier(spd)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors ${
                    speedMultiplier === spd
                      ? 'bg-[#f9cf00]/20 text-[#f9cf00] border-[#f9cf00]/50 font-semibold'
                      : 'bg-white/5 text-white/60 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 右侧：关键帧动效类型与参数面板（4列） */}
        <aside className="lg:col-span-4 border-l border-white/10 bg-[#101218] flex flex-col max-h-[calc(100vh-120px)] overflow-y-auto p-4 space-y-5">
          {selectedLayer ? (
            <>
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-white/45">当前选中图层</div>
                  <div className="text-sm font-bold text-white flex items-center gap-2 mt-0.5">
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ backgroundColor: selectedLayer.color }}
                    />
                    {selectedLayer.label}
                    <span className="text-xs font-mono text-[#f9cf00]">
                      &lt;{selectedLayer.tag}&gt;
                    </span>
                  </div>
                </div>
                {selectedConfig.type !== 'none' && (
                  <button
                    onClick={() => updateSelectedConfig({ type: 'none' })}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-rose-500/15 text-xs text-white/60 hover:text-rose-300 border border-white/10"
                  >
                    关闭该层动效
                  </button>
                )}
              </div>

              {/* 1. 选择动效预设 */}
              <div>
                <h3 className="text-xs font-semibold text-white/80 mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#f9cf00]" />
                  选择图层矢量动效类型
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {ANIM_PRESETS_META.map((preset) => {
                    const active = selectedConfig.type === preset.type;
                    return (
                      <button
                        key={preset.type}
                        onClick={() => updateSelectedConfig({ type: preset.type })}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-[#f9cf00]/15 border-[#f9cf00] text-white shadow-md'
                            : 'bg-white/[0.02] border-white/10 text-white/70 hover:bg-white/[0.06] hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-semibold flex items-center justify-between">
                          <span>{preset.label}</span>
                        </div>
                        <div className="text-[10px] text-white/45 mt-1 line-clamp-2 leading-snug">
                          {preset.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 关键帧时间与曲线参数 */}
              <div className="space-y-4 pt-2 border-t border-white/10">
                <h3 className="text-xs font-semibold text-white/80 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#f9cf00]" />
                  关键帧时间轴与幅度参数
                </h3>

                {/* 周期时长 */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-white/60">单次周期时长 (Duration)</span>
                    <span className="font-mono text-[#f9cf00]">{selectedConfig.duration} 秒</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={10}
                    step={0.2}
                    value={selectedConfig.duration}
                    onChange={(e) => updateSelectedConfig({ duration: parseFloat(e.target.value) })}
                    className="w-full accent-[#f9cf00]"
                  />
                </div>

                {/* 延迟时间 */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-white/60">启动延迟 (Delay)</span>
                    <span className="font-mono text-[#f9cf00]">{selectedConfig.delay} 秒</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={0.1}
                    value={selectedConfig.delay}
                    onChange={(e) => updateSelectedConfig({ delay: parseFloat(e.target.value) })}
                    className="w-full accent-[#f9cf00]"
                  />
                </div>

                {/* 运动幅度倍率 */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-white/60">动效幅度强度 (Intensity)</span>
                    <span className="font-mono text-[#f9cf00]">{selectedConfig.intensity}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={selectedConfig.intensity}
                    onChange={(e) =>
                      updateSelectedConfig({ intensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#f9cf00]"
                  />
                </div>

                {/* 缓动曲线与循环方向 */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-white/60 mb-1.5">缓动曲线 (Easing)</label>
                    <select
                      value={selectedConfig.easing}
                      onChange={(e) =>
                        updateSelectedConfig({ easing: e.target.value as EasingType })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#15161a] border border-white/10 text-xs text-white outline-none focus:border-[#f9cf00]"
                    >
                      <option value="ease-in-out">平滑加减速 (ease-in-out)</option>
                      <option value="linear">匀速线性 (linear)</option>
                      <option value="ease-out">柔和减速 (ease-out)</option>
                      <option value="cubic-bezier(0.34, 1.56, 0.64, 1)">
                        Q弹过冲 (cubic-bezier)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-white/60 mb-1.5">循环方式 (Direction)</label>
                    <select
                      value={selectedConfig.direction}
                      onChange={(e) =>
                        updateSelectedConfig({ direction: e.target.value as DirectionType })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#15161a] border border-white/10 text-xs text-white outline-none focus:border-[#f9cf00]"
                    >
                      <option value="alternate">往返无限循环 (alternate)</option>
                      <option value="normal">单向无限循环 (normal)</option>
                      <option value="once">仅播放一次 (once)</option>
                    </select>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="py-20 text-center text-white/40 text-xs">
              请从左侧图层列表或画布中点击选择一个 SVG 元素
            </div>
          )}
        </aside>
      </div>

      {/* 弹窗 1：查看/复制内联动态 SVG 源码 */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#14161f] border border-white/15 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[82vh]">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#f9cf00]" />
                  内联动态 SVG 源码（含 @keyframes 关键帧样式）
                </h3>
                <p className="text-xs text-white/45 mt-0.5">
                  可直接保存为 .svg 文件或粘贴进网页 HTML，无需外部 JS 即可自动运行动画
                </p>
              </div>
              <button
                onClick={() => setShowCodeModal(false)}
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto">
              <pre className="p-4 rounded-xl bg-black/60 border border-white/10 text-xs text-emerald-300 font-mono whitespace-pre-wrap break-all leading-relaxed">
                {exportableAnimatedSvgString}
              </pre>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(exportableAnimatedSvgString);
                  setCopiedCode(true);
                  toast.success('已复制完整动态 SVG 源码');
                  setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="px-4 py-2 rounded-xl bg-[#f9cf00] text-black text-xs font-semibold flex items-center gap-1.5 hover:bg-[#ffe033]"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedCode ? '已复制' : '复制动态 SVG 源码'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 弹窗 2：从「我的文件」导入 SVG */}
      {showMyFilesModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#14161f] border border-white/15 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#f9cf00]" />
                从「我的文件」选择 SVG 导入动效工坊
              </h3>
              <button
                onClick={() => setShowMyFilesModal(false)}
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto">
              {loadingFiles ? (
                <div className="py-16 text-center text-white/45 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#f9cf00]" />
                  加载我的 SVG 文件...
                </div>
              ) : myFiles.length === 0 ? (
                <div className="py-16 text-center text-white/40 text-xs">
                  暂无可用的 SVG 文件，可先使用「图片转 SVG」或「SVG 画板」创建
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {myFiles.map((file) => (
                    <button
                      key={file.id}
                      onClick={() => handleSelectMyFile(file)}
                      className="group p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-[#f9cf00]/50 text-left transition-all flex flex-col"
                    >
                      <div className="aspect-video rounded-lg bg-black/40 mb-2 overflow-hidden flex items-center justify-center">
                        <img
                          src={assetUrl(file.thumbnailUrl || file.svgUrl || file.originalUrl)}
                          alt={file.name}
                          className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="text-xs font-medium text-white truncate">{file.name}</div>
                      <div className="text-[10px] text-white/40 mt-0.5">
                        {file.width && file.height ? `${file.width}×${file.height}` : 'SVG'}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
