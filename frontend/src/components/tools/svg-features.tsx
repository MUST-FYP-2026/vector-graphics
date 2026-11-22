'use client';

import { 
  Circle, Spline, Layers, Zap, Sparkles, Sliders, 
  Upload, MousePointer2, Download, PenTool, Box, 
  Maximize2, Palette, ScanLine, Binary, Shapes, 
  Combine, Target, Cpu, Image as ImageIcon, 
  Printer, AppWindow, Code2, LayoutTemplate
} from 'lucide-react';

export function SvgFeatures() {
  // 1. 核心优势
  const coreFeatures = [
    {
      icon: Circle,
      title: '真实几何重建',
      desc: '传统算法只是简单勾勒像素块，留下锯齿和节点灾。我们通过数学几何拟合，识别出真正的圆、圆弧、贝塞尔曲线，让输出的 SVG 像人手绘一样干净。',
    },
    {
      icon: Spline,
      title: '极简锚点策略',
      desc: '每一个角点都被精确建模，每一段曲线都被数学平滑。生成极简路径，告别杂乱的节点堆，让你的矢量文件体积更小、更易二次编辑。',
    },
    {
      icon: Layers,
      title: '无缝色彩拼接',
      desc: '相邻的色块共享精确的物理边界，色彩在交界处无缝衔接，彻底消除传统矢量化产生的白边、碎片与重叠。',
    },
  ];

  // 2. 深层特性 (12宫格)
  const deepFeatures = [
    { icon: Cpu, label: 'Rust 核心引擎', desc: '底层采用 Rust 编写的高性能库，提供内存安全与极致的多线程并发能力。' },
    { icon: Shapes, label: '全形状拟合', desc: '超越传统贝塞尔逼近，精准识别并还原圆、多边形等标准几何形状。' },
    { icon: PenTool, label: '全曲线支持', desc: '支持直线、圆弧及高阶三次贝塞尔曲线，完美拟合每一处平滑过渡。' },
    { icon: Binary, label: '层次聚类分离', desc: '基于 Lab 色彩空间的聚类算法，自动构建合理的图层堆叠，避免颜色溢出。' },
    { icon: ScanLine, label: '子像素精度', desc: '分析抗锯齿边缘的像素透明度，还原出小于 1 像素的极致微小特征。' },
    { icon: Sparkles, label: 'AI 引导滤波', desc: '基于 OpenCV 的高级预处理，平滑噪点的同时完美保留边缘锐度。' },
    { icon: Target, label: '角点阈值检测', desc: '提供灵活的角点识别机制，精确控制图形的锐利与圆滑过渡走向。' },
    { icon: Palette, label: 'K-Means 色彩降维', desc: '智能量化并去除冗余杂色，提炼主色调，大幅减小生成的 SVG 体积。' },
    { icon: Maximize2, label: '无限分辨率', desc: '输出纯数学矢量路径，无论放大至巨幅海报还是广告牌，边缘始终锐利。' },
    { icon: Sliders, label: '多维度参数微调', desc: '开放差异度、迭代次数等底层参数，平衡“极致细节”与“文件体积”。' },
    { icon: Zap, label: '并行加速渲染', desc: '针对大图进行底层的分块优化，充分利用多核算力，实现秒级响应。' },
    { icon: Combine, label: '自适应片段合并', desc: '智能过滤微小碎片，消除因噪点产生的碎片路径，输出更干净整洁。' },
  ];

  // 3. 应用场景
  const useCases = [
    {
      icon: LayoutTemplate,
      title: 'Logo 与品牌资产',
      desc: '将低像素的旧 Logo、扫描件重建为高精度的矢量母版。支持无损放大，完美适用于名片、广告牌或印刷品。',
    },
    {
      icon: AppWindow,
      title: 'UI 图标与插画',
      desc: '快速将位图设计稿或截图转化为可编辑的 SVG 组件。体积极小，完美融入 React/Vue 等前端工程，支持改色与缩放。',
    },
    {
      icon: ImageIcon,
      title: '照片与二次元线稿',
      desc: '利用内置的 AI 预处理模块，平滑照片噪点。将动漫插画、实拍照片转化为具有平滑色块的艺术矢量图。',
    },
    {
      icon: Printer,
      title: '印刷与激光雕刻',
      desc: '生成结构清晰的路径，方便导入激光切割机、CNC 雕刻机或丝网印刷软件。边缘锐利，路径闭合完美。',
    },
  ];

  // 4. 使用步骤
  const steps = [
    { icon: Upload, step: '01', title: '拖拽上传', desc: '支持 PNG、JPG、WebP 等多种位图格式。' },
    { icon: MousePointer2, step: '02', title: '微调预览', desc: '调节图层差异、颜色精度与预处理，实时查看渲染结果。' },
    { icon: Download, step: '03', title: '导出 SVG', desc: '下载纯净的 SVG 代码，或直接保存到云端文件库。' },
  ];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-28 py-20 px-4 mt-16">
      
      {/* 1. 核心优势 */}
      <section>
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/20 text-[#f9cf00] text-xs font-medium mb-4">
            <Sparkles className="w-3 h-3" />
            核心技术突破
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            不只是描摹轮廓，而是<span className="text-[#f9cf00]">重建几何</span>
          </h2>
          <p className="text-white/60 max-w-2xl mx-auto text-sm leading-relaxed">
            我们抛弃了传统的“像素边缘追踪”方案，转而使用高级几何算法重新推断你的图形原本的样子。
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {coreFeatures.map((f) => (
            <div key={f.title} className="glass-card p-8 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/10 transition-all duration-300">
              <div className="w-12 h-12 rounded-xl bg-[#f9cf00]/10 flex items-center justify-center mb-6">
                <f.icon className="w-6 h-6 text-[#f9cf00]" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-3">{f.title}</h3>
              <p className="text-sm text-white/60 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. 深层特性 (12宫格) */}
      <section>
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">全功能的矢量化引擎</h2>
          <p className="text-white/50 text-sm">每一个参数，都是为了极致的矢量质量而设计。</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {deepFeatures.map((f) => (
            <div key={f.label} className="glass-card p-6 rounded-2xl border border-white/5 bg-white/[0.01] flex flex-col gap-4 hover:bg-white/[0.03] hover:border-blue-400/30 transition-all group">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                <f.icon className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h4 className="text-[13px] font-bold text-white mb-2 tracking-wide">{f.label}</h4>
                <p className="text-xs text-white/50 leading-relaxed mb-3">{f.desc}</p>
                <div className="text-[10px] text-blue-400/60 font-medium flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  了解详情 +
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 应用场景 */}
      <section>
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">为你的工作流而造</h2>
          <p className="text-white/50 text-sm">无论是设计、开发还是工业制造，生成的矢量图都能直接投入下一步。</p>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {useCases.map((u) => (
            <div key={u.title} className="glass-card p-8 rounded-3xl border border-white/5 bg-gradient-to-br from-white/[0.03] to-transparent flex gap-5">
              <div className="shrink-0 mt-1">
                <u.icon className="w-7 h-7 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white mb-2">{u.title}</h3>
                <p className="text-sm text-white/60 leading-relaxed">{u.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. 使用步骤 */}
      <section>
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">只需三步，完成矢量化</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s) => (
            <div key={s.step} className="glass-card p-8 rounded-3xl border border-white/5 relative bg-white/[0.02] overflow-hidden group">
              <span className="absolute -top-4 -right-2 text-7xl font-black text-white/[0.03] select-none group-hover:text-[#f9cf00]/10 transition-colors">{s.step}</span>
              <s.icon className="w-7 h-7 text-white mb-5" />
              <h3 className="text-lg font-semibold text-white mb-2">{s.title}</h3>
              <p className="text-sm text-white/50 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. 底层技术说明 (SEO & 专业性) */}
      <section className="border-t border-white/10 pt-16">
        <div className="grid md:grid-cols-2 gap-12 text-sm text-white/50 leading-relaxed">
          <div>
            <h3 className="text-white font-semibold mb-4 text-base">关于栅格图到矢量图的转换</h3>
            <p className="mb-4">
              栅格图像（如 PNG、JPG、WebP）是由固定网格的彩色像素点构成的，放大后会失真模糊。而 SVG 是描述数学几何形状的矢量格式，无论放大多少倍都能保持完美的清晰度与锐利的边缘。
            </p>
            <p>
              我们的平台基于 Rust 编写的高性能 VTracer 核心，结合 OpenCV 图像预处理算法。不仅支持常见位图格式输入，还能输出极度精简、易于代码编辑的 SVG 路径。
            </p>
          </div>
          <div>
            <h3 className="text-white font-semibold mb-4 text-base">极速、安全、完全在浏览器中协作</h3>
            <p className="mb-4">
              无需安装任何笨重的桌面软件。我们的图像处理流水线运行在云端弹性算力或本地高性能服务上，几秒钟内即可完成数百万像素的解析与贝塞尔曲线拟合。
            </p>
            <p>
              同时，转换完成的 SVG 立即拥有无限分辨率。您可以直接将其嵌入网页代码（体积远小于 PNG），或者交付给印刷厂、激光雕刻机进行高精度生产，彻底打通设计与制造的边界。
            </p>
          </div>
        </div>
      </section>

    </div>
  );
}
