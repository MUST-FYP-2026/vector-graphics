'use client';

import { 
  Monitor, Layers, Gauge, CheckCircle2, Image as ImageIcon, 
  ShieldCheck, Code2, Smartphone, Palette, Scaling, Zap, FileImage 
} from 'lucide-react';

export function PngFeatures() {
  const coreFeatures = [
    { icon: Scaling, title: '矢量光栅化引擎', desc: '基于高精度 Canvas API，将数学矢量路径精准映射至像素网格。支持 1x 至 4x 倍率超采样，确保在 Retina 等高分屏下依然锐利细腻。' },
    { icon: ShieldCheck, title: 'Alpha 通道无损映射', desc: '完美保留 SVG 源文件中的透明背景与半透明渐变属性。导出的 PNG 在深浅色背景下均无白底残留，满足 UI 设计与印刷的严苛要求。' },
    { icon: Zap, title: '浏览器端沙盒渲染', desc: '无需将源文件上传至服务器，完全利用本地浏览器的硬件加速能力执行光栅化。不仅消除了网络传输延迟，更从物理上保障了设计稿的绝对隐私。' },
  ];

  const deepFeatures = [
    { icon: Monitor, label: 'Canvas 硬件加速', desc: '调用底层 GPU 进行像素合成，极大缩短渲染时间，告别漫长等待。' },
    { icon: Layers, label: '双三次插值补偿', desc: '应用 Bicubic 插值算法，在缩放时智能计算相邻像素权重，抑制锯齿产生。' },
    { icon: Palette, label: '色彩空间管理', desc: '严格遵循 sRGB 与 Display P3 色彩映射标准，确保导出的色彩所见即所得。' },
    { icon: ImageIcon, label: '流式数据编码', desc: '直接将画布像素流转码为 PNG 数据块，避免二次内存拷贝带来的性能开销。' },
    { icon: Smartphone, label: '自适应 DPR 解析', desc: '智能识别设备的 Device Pixel Ratio，按需生成物理像素，避免无效的超大图生成。' },
    { icon: Gauge, label: '分块渲染防 OOM', desc: '针对包含上万个节点的超大型 SVG，采用视口分块计算，防止浏览器内存溢出崩溃。' },
    { icon: Code2, label: '无损压缩流', desc: '采用 Deflate 压缩算法对像素数据重组，在保持绝对无损画质的前提下极限压缩文件体积。' },
    { icon: FileImage, label: '多格式图像导出', desc: '核心引擎不仅支持 PNG，还可动态切换导出 JPEG/WebP，满足不同场景的格式兼容。' },
  ];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-16 pt-8 pb-12 px-4 border-t border-white/10 mt-0">
      <section>
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">将矢量完美<span className="text-blue-400">栅格化</span></h2>
          <p className="text-white/60 max-w-2xl mx-auto text-sm leading-relaxed">把纯粹的数学几何坐标，精准映射为高质量的像素网格，满足所有数字与印刷场景。</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {coreFeatures.map((f) => (
            <div key={f.title} className="glass-card p-8 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mb-6">
                <f.icon className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-3">{f.title}</h3>
              <p className="text-sm text-white/60 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">专业级光栅化架构</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {deepFeatures.map((f) => (
            <div key={f.label} className="glass-card p-6 rounded-2xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.03] hover:border-blue-400/30 transition-all group flex flex-col">
              <f.icon className="w-6 h-6 text-blue-400 mb-4 group-hover:scale-110 transition-transform" />
              <h4 className="text-[13px] font-bold text-white mb-2">{f.label}</h4>
              <p className="text-xs text-white/50 leading-relaxed flex-1">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
