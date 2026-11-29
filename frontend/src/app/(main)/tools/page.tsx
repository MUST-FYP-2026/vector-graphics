'use client';

import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { ImagePlus, FileImage, ArrowRight, Zap, LayoutTemplate, Film, Terminal, Layers, Gauge } from 'lucide-react';

export default function ToolsPage() {
  return (
    <>
      <Header />
      <main className="min-h-screen py-16 px-6 relative overflow-hidden flex flex-col justify-center">
        {/* 背景光晕 */}
        <div className="absolute top-0 left-1/4 w-[800px] h-[500px] bg-[#f9cf00]/10 blur-[150px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[400px] bg-blue-500/10 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-6xl mx-auto w-full">
          <div className="text-center mb-16">
            <h1 className="text-4xl font-bold mb-4 text-white">
              SVG <span className="text-[#f9cf00]">工作台</span>
            </h1>
            <p className="text-lg text-white/80">
              从位图到矢量，从矢量到位图。一站式打通你的图像处理工作流。
            </p>
          </div>

          {/* 六大核心工具卡片 */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* 图片转 SVG */}
            <Link
              href="/tools/image-to-svg"
              className="group relative flex flex-col p-10 rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-[#f9cf00]/40 transition-all duration-300 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-[#f9cf00]/10 blur-[60px] rounded-full pointer-events-none group-hover:bg-[#f9cf00]/20 transition-colors" />
              <div className="w-16 h-16 rounded-2xl bg-[#f9cf00]/15 flex items-center justify-center mb-8 border border-[#f9cf00]/30 group-hover:scale-110 transition-transform duration-300">
                <ImagePlus className="w-8 h-8 text-[#f9cf00]" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">图片转 SVG</h2>
              <p className="text-sm text-white/70 leading-relaxed mb-8 flex-1">
                上传 PNG / JPG / WebP 图片，使用 VTracer 引擎自动矢量化，生成可无限放大的矢量图形。支持 AI 滤波预处理，让边缘更平滑。
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-[#f9cf00]" /> 三档精度：标准 / 高精度 / 超高清</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-[#f9cf00]" /> 适合图标、Logo、插画及二次元线稿</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-[#f9cf00]" /> 支持参数微调，预览即所得</li>
              </ul>
              <div className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-[#f9cf00] group-hover:gap-3 transition-all">
                开始转换 <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* SVG 转 PNG */}
            <Link
              href="/tools/image-to-svg?tab=svg2png"
              className="group relative flex flex-col p-10 rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-blue-400/40 transition-all duration-300 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/10 blur-[60px] rounded-full pointer-events-none group-hover:bg-blue-500/20 transition-colors" />
              <div className="w-16 h-16 rounded-2xl bg-blue-500/15 flex items-center justify-center mb-8 border border-blue-500/30 group-hover:scale-110 transition-transform duration-300">
                <FileImage className="w-8 h-8 text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">SVG 转 PNG</h2>
              <p className="text-sm text-white/70 leading-relaxed mb-8 flex-1">
                把矢量 SVG 导出为高分辨率像素位图，支持自定义多倍分辨率与背景透明度，满足分享、打印或嵌入各类应用的需求。
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-blue-400" /> 1x / 2x / 4x 多倍分辨率导出</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-blue-400" /> 完美保留透明背景色板</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-blue-400" /> 纯浏览器本地渲染，极速且隐私安全</li>
              </ul>
              <div className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-blue-400 group-hover:gap-3 transition-all">
                开始导出 <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* 2D 场景合成 */}
            <Link
              href="/tools/scene-composer"
              className="group relative flex flex-col p-10 rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-purple-400/40 transition-all duration-300 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-purple-500/10 blur-[60px] rounded-full pointer-events-none group-hover:bg-purple-500/20 transition-colors" />
              <div className="w-16 h-16 rounded-2xl bg-purple-500/15 flex items-center justify-center mb-8 border border-purple-500/30 group-hover:scale-110 transition-transform duration-300">
                <LayoutTemplate className="w-8 h-8 text-purple-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">2D 场景合成</h2>
              <p className="text-sm text-white/70 leading-relaxed mb-8 flex-1">
                结合自然语言文本描述与多图层矢量素材库，自由编排远中近景、对齐分布并一键合成完整 2D 矢量场景。
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-purple-400" /> 文本提示词一键生成多图层场景</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-purple-400" /> 内置矢量素材库 + 导入个人 SVG</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-purple-400" /> 多选对齐分布与智能构图排版</li>
              </ul>
              <div className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-purple-400 group-hover:gap-3 transition-all">
                开始使用 <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* SVG 动效工坊 */}
            <Link
              href="/tools/svg-animator"
              className="group relative flex flex-col p-10 rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-emerald-400/40 transition-all duration-300 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 blur-[60px] rounded-full pointer-events-none group-hover:bg-emerald-500/20 transition-colors" />
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 flex items-center justify-center mb-8 border border-emerald-500/30 group-hover:scale-110 transition-transform duration-300">
                <Film className="w-8 h-8 text-emerald-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">SVG 动效工坊</h2>
              <p className="text-sm text-white/70 leading-relaxed mb-8 flex-1">
                为静态 SVG 图层赋予路径描边生长、呼吸脉冲、环绕旋转、轻盈悬浮与霓虹流光微动效，支持实时预览并导出内联动态 SVG 或高清视频。
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-emerald-400" /> 8 种微动效预设 + 智能一键编排</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-emerald-400" /> 独立图层时长、延迟与强度曲线控制</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-emerald-400" /> 导出自包含动态 SVG 与 WebM 视频</li>
              </ul>
              <div className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-emerald-400 group-hover:gap-3 transition-all">
                开始创作 <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* 批量图片转 SVG */}
            <Link
              href="/tools/batch-convert"
              className="group relative flex flex-col p-10 rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-amber-400/40 transition-all duration-300 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/10 blur-[60px] rounded-full pointer-events-none group-hover:bg-amber-500/20 transition-colors" />
              <div className="w-16 h-16 rounded-2xl bg-amber-500/15 flex items-center justify-center mb-8 border border-amber-400/30 group-hover:scale-110 transition-transform duration-300">
                <Layers className="w-8 h-8 text-amber-400" />
              </div>
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-2xl font-bold text-white">批量图片转 SVG</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 font-semibold border border-amber-400/30">NEW</span>
              </div>
              <p className="text-sm text-white/70 leading-relaxed mb-8 flex-1">
                一次拖拽最多 20 张图片并行入队，借助 RabbitMQ 异步消费与 SSE 实时追踪每张进度，支持一键打包导出 ZIP 与批量云端归档。
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-amber-400" /> 单批次最多 20 张并行矢量化</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-amber-400" /> 逐卡片 SSE 进度与路径/颜色统计</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-amber-400" /> 服务端流式 ZIP 打包 + 批量存云端</li>
              </ul>
              <div className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-amber-400 group-hover:gap-3 transition-all">
                批量处理 <ArrowRight className="w-4 h-4" />
              </div>
            </Link>

            {/* 多引擎质量对比 & SVG 压缩优化 */}
            <Link
              href="/tools/svg-benchmark"
              className="group relative flex flex-col p-10 rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-cyan-400/40 transition-all duration-300 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-cyan-500/10 blur-[60px] rounded-full pointer-events-none group-hover:bg-cyan-500/20 transition-colors" />
              <div className="w-16 h-16 rounded-2xl bg-cyan-500/15 flex items-center justify-center mb-8 border border-cyan-400/30 group-hover:scale-110 transition-transform duration-300">
                <Gauge className="w-8 h-8 text-cyan-400" />
              </div>
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-2xl font-bold text-white">质量评测与压缩</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400/15 text-cyan-300 font-semibold border border-cyan-400/30">NEW</span>
              </div>
              <p className="text-sm text-white/70 leading-relaxed mb-8 flex-1">
                量化评测不同矢量化方案的 PSNR / SSIM / 像素误差热力图与路径紧凑度，并提供前后端联动 SVG 瘦身优化与视觉无损校验。
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-cyan-400" /> 分屏擦除 + 误差热力图 + PSNR/SSIM</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-cyan-400" /> 一键导出论文级 Markdown / CSV 榜单</li>
                <li className="flex items-center gap-2 text-sm text-white/90"><Zap className="w-4 h-4 text-cyan-400" /> 浮点精度裁剪、碎块治理与安全清洗</li>
              </ul>
              <div className="mt-auto inline-flex items-center gap-2 text-sm font-medium text-cyan-400 group-hover:gap-3 transition-all">
                开始评测 <ArrowRight className="w-4 h-4" />
              </div>
            </Link>
          </div>

          {/* 开放平台开发者入口 Banner */}
          <div className="mt-10 p-6 sm:p-8 rounded-3xl backdrop-blur-2xl bg-white/[0.03] border border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center shrink-0">
                <Terminal className="w-6 h-6 text-[#f9cf00]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">Vector Graphics 开放平台 OpenAPI v1</h3>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#f9cf00]/15 text-[#f9cf00] font-semibold border border-[#f9cf00]/30">NEW</span>
                </div>
                <p className="text-xs sm:text-sm text-white/70 mt-1">
                  申请专属 API Key，在你的微服务与自动化脚本中直接调用图片转 SVG 与 SVG 转 PNG 接口，支持在线沙盒调试与实时配额监控。
                </p>
              </div>
            </div>
            <Link
              href="/developer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-[#f9cf00] hover:text-black text-white text-sm font-semibold transition-all shrink-0"
            >
              进入开发者中心 <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
