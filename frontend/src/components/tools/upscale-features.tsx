'use client';

import { 
  Sparkles, Cpu, ImagePlus, Wand2, Layers, Zap, 
  Maximize2, Palette, Eye, Film, Camera, ScanFace 
} from 'lucide-react';

export function UpscaleFeatures() {
  const coreFeatures = [
    { icon: Wand2, title: '生成对抗网络重构', desc: '基于 Real-ESRGAN 的深度学习模型。生成器网络通过海量数据学习图像的高频分布，在放大时并非简单插值，而是“重建”出原本模糊的纹理与发丝。' },
    { icon: Cpu, title: '本地 GPU 张量加速', desc: '直接调用本地显卡的 CUDA 核心进行浮点运算。相比传统 CPU 算法，并行计算能力提升百倍，几秒钟即可完成千万像素级别的超分辨率推理。' },
    { icon: Layers, title: '多域自适应预训练', desc: '内置动漫、通用、2x 三套专精模型权重。针对二次元色块与真实照片的光影特性进行专项优化，避免单一模型导致的过度锐化或涂抹感。' },
  ];

  const deepFeatures = [
    { icon: Sparkles, label: '对抗训练机制', desc: '生成器与判别器相互博弈，迫使模型生成逼近真实物理世界的像素细节。' },
    { icon: ImagePlus, label: '高频特征提取', desc: '利用残差网络（ResNet）深层结构，精确捕捉并补偿原图在压缩中丢失的边缘特征。' },
    { icon: Zap, label: '显存瓶颈优化', desc: '采用 Tile-based 分块推理技术，将大图切片处理后再无缝拼接，突破显存物理上限。' },
    { icon: Maximize2, label: '亚像素卷积', desc: '在网络末端使用 Sub-pixel Convolution，在不增加计算量的前提下输出高倍率分辨率。' },
    { icon: Palette, label: '色彩空间约束', desc: '引入色彩损失函数（Color Loss），防止模型在放大过程中产生颜色偏移或边缘色晕。' },
    { icon: Eye, label: '伪影抑制算法', desc: '专门针对 JPEG 压缩产生的块状噪点与振铃效应进行对抗训练，实现降噪与锐化同步。' },
    { icon: Camera, label: '真实退化模型', desc: '模拟真实世界中的模糊、噪点与压缩链路，使得老旧相片修复后的结果更加自然。' },
    { icon: Film, label: '二次元线稿保护', desc: '针对动漫场景专门调整权重，在放大色块的同时，确保线条平滑且无锯齿生成。' },
  ];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-16 pt-8 pb-12 px-4 border-t border-white/10 mt-0">
      <section>
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">突破像素限制，<span className="text-emerald-400">重构真实细节</span></h2>
          <p className="text-white/60 max-w-2xl mx-auto text-sm leading-relaxed">深度学习驱动的超分辨率技术，让低清图像重获新生，不仅是变大，更是变清晰。</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {coreFeatures.map((f) => (
            <div key={f.title} className="glass-card p-8 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-6">
                <f.icon className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-3">{f.title}</h3>
              <p className="text-sm text-white/60 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">底层超分引擎架构</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {deepFeatures.map((f) => (
            <div key={f.label} className="glass-card p-6 rounded-2xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] hover:border-emerald-400/30 transition-all group flex flex-col">
              <f.icon className="w-6 h-6 text-emerald-400 mb-4 group-hover:scale-110 transition-transform" />
              <h4 className="text-[13px] font-bold text-white mb-2">{f.label}</h4>
              <p className="text-xs text-white/50 leading-relaxed flex-1">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
