'use client';

import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { ImagePlus, FileImage, ArrowRight, Sparkles, Zap, LayoutTemplate } from 'lucide-react';

/**
 * SVG 工作台介绍页。
 * 左右对称展示两个核心功能：图片转 SVG、SVG 转 PNG。
 */
export default function ToolsPage() {
  return (
    <div className="min-h-screen relative">
      <Header />

      <main className="relative z-10 max-w-7xl mx-auto px-6 pt-16 pb-24">
        {/* 顶部标题 */}
        <div className="text-center mb-14">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-6">
            <Sparkles className="w-3.5 h-3.5 text-[#f9cf00]" />
            SVG 工作台
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            两种模式，一个工作台
          </h1>
          <p className="text-base text-white/50 max-w-2xl mx-auto">
            上传图片生成矢量图形，或将 SVG 导出为任意分辨率的位图
          </p>
        </div>

        {/* 三大卡片 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* 左：图片转 SVG */}
          <Link
            href="/tools/image-to-svg?tab=img2svg"
            className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#f9cf00]/10 via-transparent to-transparent border border-white/10 hover:border-[#f9cf00]/50 transition-all p-8 min-h-[420px] flex flex-col"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#f9cf00]/10 blur-3xl rounded-full pointer-events-none" />

            <div className="relative flex-1">
              <div className="w-14 h-14 rounded-2xl bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center mb-6">
                <ImagePlus className="w-7 h-7 text-[#f9cf00]" />
              </div>

              <h2 className="text-2xl font-bold text-white mb-3">
                图片转 SVG
              </h2>
              <p className="text-sm text-white/60 leading-relaxed mb-6">
                上传 PNG / JPG / WebP 图片，用 VTracer 引擎自动矢量化，
                生成可任意缩放不失真的矢量图形。
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-[#f9cf00]" />
                  <span>三档精度：标准 / 高精度 / 超高清</span>
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-[#f9cf00]" />
                  <span>适合图标、Logo、插画</span>
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-[#f9cf00]" />
                  <span>文件小，可无限放大</span>
                </div>
              </div>
            </div>

            <div className="relative mt-8 inline-flex items-center gap-2 text-[#f9cf00] text-sm font-medium group-hover:gap-3 transition-all">
              开始使用 <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          {/* 中：SVG 转 PNG */}
          <Link
            href="/tools/image-to-svg?tab=svg2png"
            className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500/10 via-transparent to-transparent border border-white/10 hover:border-blue-400/50 transition-all p-8 min-h-[420px] flex flex-col"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 blur-3xl rounded-full pointer-events-none" />

            <div className="relative flex-1">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center mb-6">
                <FileImage className="w-7 h-7 text-blue-400" />
              </div>

              <h2 className="text-2xl font-bold text-white mb-3">
                SVG 转 PNG
              </h2>
              <p className="text-sm text-white/60 leading-relaxed mb-6">
                把矢量 SVG 导出为像素位图，支持 1x / 2x / 4x 分辨率，
                保留透明度，适合预览、分享或嵌入其他应用。
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-blue-400" />
                  <span>1x / 2x / 4x 多倍分辨率</span>
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-blue-400" />
                  <span>保留透明背景</span>
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-blue-400" />
                  <span>本地渲染，无需上传服务器</span>
                </div>
              </div>
            </div>

            <div className="relative mt-8 inline-flex items-center gap-2 text-blue-400 text-sm font-medium group-hover:gap-3 transition-all">
              开始使用 <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          {/* 右：2D 场景合成 */}
          <Link
            href="/tools/scene-composer"
            className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-500/10 via-transparent to-transparent border border-white/10 hover:border-purple-400/50 transition-all p-8 min-h-[420px] flex flex-col"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 blur-3xl rounded-full pointer-events-none" />

            <div className="relative flex-1">
              <div className="w-14 h-14 rounded-2xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center mb-6">
                <LayoutTemplate className="w-7 h-7 text-purple-400" />
              </div>

              <h2 className="text-2xl font-bold text-white mb-3">
                2D 场景合成
              </h2>
              <p className="text-sm text-white/60 leading-relaxed mb-6">
                结合自然语言文本描述与多图层矢量素材库，自由编排远中近景、对齐分布并一键合成完整 2D 矢量场景。
              </p>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-purple-400" />
                  <span>文本提示词一键生成多图层场景</span>
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-purple-400" />
                  <span>内置矢量素材库 + 导入个人 SVG</span>
                </div>
                <div className="flex items-center gap-2 text-white/50">
                  <Zap className="w-3.5 h-3.5 text-purple-400" />
                  <span>多选对齐分布与智能构图排版</span>
                </div>
              </div>
            </div>

            <div className="relative mt-8 inline-flex items-center gap-2 text-purple-400 text-sm font-medium group-hover:gap-3 transition-all">
              开始使用 <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>
      </main>
    </div>
  );
}