'use client';

import { X } from 'lucide-react';

export interface FeatureData {
  key: string;
  title: string;
  subtitle: string;
  intro: string;
  tech: string[];
  features: { name: string; desc: string }[];
  useCases: string[];
}

export const FEATURE_DETAILS: Record<string, FeatureData> = {
  svg: {
    key: 'svg',
    title: '图片转 SVG',
    subtitle: '位图矢量化',
    intro: '把 PNG / JPG / WebP 等位图，通过 VTracer 引擎转换为可无限缩放的 SVG 矢量图形，保留原始线条与色块，适合各种场景的高保真矢量化。',
    tech: ['VTracer（Rust 内核）', 'FastAPI', 'Pillow 图片预处理'],
    features: [
      { name: '三档精度', desc: '标准 / 高精度 / 超高清，按需平衡文件体积和细节' },
      { name: '11 项参数可调', desc: '颜色精度、图层差异、曲线拟合、噪点过滤等' },
      { name: '多格式支持', desc: 'PNG / JPG / JPEG / WebP，单文件最大 10MB' },
      { name: '安全清洗', desc: '自动过滤 script / on* 事件等 XSS 载体' },
    ],
    useCases: ['图标设计', 'Logo 矢量化', '插画转矢量', '印刷品制作', '徽章与印章'],
  },
  upscale: {
    key: 'upscale',
    title: 'AI 放大',
    subtitle: 'Real-ESRGAN 超分',
    intro: '基于 Real-ESRGAN 深度学习模型，智能放大图片并补充细节、保留线条和纹理。支持 GPU 加速，512×512 图约 1-3 秒完成 4 倍放大。',
    tech: ['Real-ESRGAN', 'PyTorch + CUDA', 'RTX GPU 加速'],
    features: [
      { name: '三档模型', desc: '动漫插画 / 通用图片 / 2倍放大' },
      { name: '显存自适应', desc: '根据 GPU 显存自动分块，8GB 也能跑大图' },
      { name: 'GPU 加速', desc: '相比 CPU 快 30-50 倍' },
      { name: '进度可视化', desc: '粒子动画展示处理进度' },
    ],
    useCases: ['老照片修复', '动漫插画超分', '头像放大', '印刷品增量', '素材二次利用'],
  },
  community: {
    key: 'community',
    title: '社区广场',
    subtitle: '分享与互动',
    intro: '发布作品、互动评分、发现优质创作。完整的社区生态：作品发布、点赞、收藏夹、评论回复、评分系统、标签筛选、全文搜索、热度排行。',
    tech: ['Spring Boot + MyBatis-Plus', 'MySQL 8.0 + JWT', 'React 19 + TanStack Query'],
    features: [
      { name: '作品发布', desc: '标题 + 描述 + 多图 + 标签，从我的文件中选择' },
      { name: '互动生态', desc: '点赞 / 收藏（支持收藏夹）/ 评论（支持回复）/ 评分（1-10 分）' },
      { name: '搜索筛选', desc: '关键词 + 时间范围 + 作品格式 + 标签包含/排除' },
      { name: '热度排行', desc: '日榜 / 周榜 / 月榜 / 年榜 / 总榜' },
    ],
    useCases: ['作品展示', '创作者互动', '发现优质内容', '积累粉丝', '获取反馈'],
  },
  files: {
    key: 'files',
    title: '文件管理',
    subtitle: '集中管理',
    intro: '集中管理所有转换和超分生成的文件。支持分类筛选、批量操作、快速预览，让创作过程井然有序。',
    tech: ['Spring Boot + MySQL', '本地存储 / Cloudflare R2 可切换'],
    features: [
      { name: '分页浏览', desc: '20 / 50 / 100 条每页，分类标签切换' },
      { name: '批量操作', desc: '勾选多个文件一次性删除' },
      { name: '卡片缩放', desc: '180-420px 自由调整缩略图大小' },
      { name: '快速预览', desc: '点击图片放大查看，支持拖拽和缩放' },
    ],
    useCases: ['集中管理创作产物', '清理冗余文件', '快速定位素材', '批量整理'],
  },
};

export function FeatureIntroModal({ feature, onClose }: { feature: FeatureData; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-8 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5">
          <div>
            <h3 className="text-xl font-bold">{feature.title}</h3>
            <p className="text-xs text-[#f9cf00] mt-1">{feature.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <section>
            <h4 className="text-sm font-medium mb-2">简介</h4>
            <p className="text-sm text-white/70 leading-relaxed">{feature.intro}</p>
          </section>

          <section>
            <h4 className="text-sm font-medium mb-3">技术栈</h4>
            <div className="flex flex-wrap gap-2">
              {feature.tech.map((t) => (
                <span
                  key={t}
                  className="px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-xs"
                >
                  {t}
                </span>
              ))}
            </div>
          </section>

          <section>
            <h4 className="text-sm font-medium mb-3">核心功能</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {feature.features.map((f) => (
                <div key={f.name} className="px-4 py-3 rounded-lg bg-white/5 border border-white/10">
                  <p className="text-sm font-medium mb-1">{f.name}</p>
                  <p className="text-xs text-white/50 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h4 className="text-sm font-medium mb-3">适用场景</h4>
            <div className="flex flex-wrap gap-2">
              {feature.useCases.map((u) => (
                <span
                  key={u}
                  className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/70 text-xs"
                >
                  {u}
                </span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}