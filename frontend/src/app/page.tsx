'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Header } from '@/components/layout/header';
import { FeatureIntroModal, FEATURE_DETAILS } from '@/components/feature-intro';
import { StatsBanner } from '@/components/stats-banner';
import { useAuthStore } from '@/stores/auth-store';
import { Image as ImageIcon, Sparkles, FolderOpen, ArrowRight, Zap, Wand2 } from 'lucide-react';



export default function HomePage() {
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const { user, hydrated } = useAuthStore();

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-[#f9cf00]/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[400px] bg-[#ff9500]/5 blur-[100px] rounded-full" />
      </div>

      <Header />

      <main className="relative z-10 max-w-7xl mx-auto px-6 pt-20 pb-24">
        {/* Hero */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-8">
            <span className="w-2 h-2 rounded-full bg-[#f9cf00] animate-pulse" />
            全新矢量化 + AI 超分引擎
          </div>

          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
            准备好开始
            <br />
            <span className="bg-gradient-to-r from-[#f9cf00] to-[#ff9500] bg-clip-text text-transparent">
              矢量创作
            </span>
            了吗？
          </h1>
          
                    {/* ==================== 平台统计 ==================== */}
          <div className="max-w-7xl mx-auto px-6 mb-12">
            <StatsBanner />
          </div>

          <p className="text-lg text-[#f2f2f2]/60 max-w-2xl mx-auto">
            图片转 SVG · AI 图片放大 · 一站式矢量图形创作平台
          </p>

          {hydrated && !user && (
            <div className="flex items-center justify-center gap-3 mt-8">
              <Link href="/register" className="btn-primary px-6 py-2.5">
                免费注册 <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/login" className="btn-secondary px-6 py-2.5">
                已有账号
              </Link>
            </div>
          )}
        </div>

        


            {activeFeature && FEATURE_DETAILS[activeFeature] && (
        <FeatureIntroModal
          feature={FEATURE_DETAILS[activeFeature]}
          onClose={() => setActiveFeature(null)}
        />
      )}
</main>

      <footer className="relative z-10 border-t border-white/5 py-8 text-center text-sm text-[#f2f2f2]/40">
        Vector Graphics · 图片转 SVG + AI 放大
      </footer>
    </div>
  );
}
