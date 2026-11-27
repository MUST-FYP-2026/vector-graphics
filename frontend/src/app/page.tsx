'use client';

import { useEffect, useRef, useState } from 'react';
import { Header } from '@/components/layout/header';
import { getStatsOverview } from '@/lib/api/stats';
import type { StatsOverview } from '@/types/api';
import { Image as ImageIcon, ScanLine, PenTool, Users, ArrowUpRight, RefreshCw, Shapes, Activity, Layers3, UploadCloud, ArrowRight, Compass, FolderOpen } from 'lucide-react';
import Link from 'next/link';

export default function HomePage() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [lens, setLens] = useState({ x: 50, y: 50 });
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getStatsOverview().then(setStats).catch(() => setStats(null));
  }, []);

  const moveLens = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    setLens({
      x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)),
    });
  };

  const metrics = [
    { label: '注册用户', value: stats?.totalUsers, icon: Users },
    { label: '公开作品', value: stats?.totalPosts, icon: PenTool },
    { label: '累计转换', value: stats?.totalConversions, icon: RefreshCw },
    { label: '近 7 天活跃用户', value: stats?.activeUsers7d, icon: ArrowUpRight },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors">
      <Header />
      <main>
        <section className="relative overflow-hidden border-b border-border bg-background">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-30 dark:opacity-15 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:32px_32px]" />
          <div className="relative mx-auto grid max-w-[1440px] items-start gap-9 px-5 py-10 sm:px-8 lg:grid-cols-[.92fr_1.08fr] lg:gap-12 lg:px-12 lg:py-14">
            <div>
              <div className="mb-5 flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-sky-800 dark:text-sky-300">
                <span className="h-4 w-1 rounded-full bg-primary" />矢量创作与分享平台
              </div>
              <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl xl:text-[4.2rem]">
                每一条曲线，<br />都值得<span className="text-primary">认真描绘。</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
                Vector Graphics 将图片矢量化、AI 高清放大、SVG 编辑与创作交流整合在一起，让图形从灵感走向可编辑、可分享的作品。
              </p>
              <div className="mt-7 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
                <Feature icon={ImageIcon} title="图片转 SVG" detail="生成可编辑矢量图" />
                <Feature icon={ScanLine} title="AI 图片放大" detail="增强分辨率细节" />
                <Feature icon={PenTool} title="编辑与分享" detail="继续创作并交流" />
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted">
                <span>PNG · JPG · WebP</span><span className="text-primary">→</span><span>SVG · 可编辑路径</span>
              </div>
              <Link href="/tools/image-to-svg?tab=img2svg" className="group mt-7 flex min-h-28 max-w-xl items-center gap-4 rounded-xl border-2 border-dashed border-sky-700/35 bg-card/80 p-5 transition hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-sky-300/30 dark:hover:border-primary sm:min-h-32 sm:p-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-sky-700/10 text-sky-800 transition group-hover:bg-primary group-hover:text-primary-foreground dark:bg-sky-300/10 dark:text-sky-300"><UploadCloud className="h-6 w-6" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold sm:text-lg">选择图片，开始矢量创作</span>
                  <span className="mt-1 block text-sm text-muted">点击前往图片转 SVG · PNG、JPG、WebP</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
              <div className="mt-3 grid max-w-xl grid-cols-2 gap-3">
                <QuickLink href="/community" icon={Compass} title="逛逛创作社区" detail="发现并交流作品" />
                <QuickLink href="/my/files" icon={FolderOpen} title="打开我的文件" detail="管理已保存的创作" />
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs sm:px-5">
                <div className="font-mono text-muted">sample-coffee-shop.png <span className="px-1">·</span> 1024 × 1024</div>
                <span className="font-medium text-sky-800 dark:text-sky-300">拖动鼠标查看矢量效果</span>
              </div>
              <div
                ref={previewRef}
                className="relative aspect-square cursor-none touch-pan-y overflow-hidden bg-[#f7ecd7]"
                onPointerMove={moveLens}
                onPointerLeave={() => setLens({ x: 50, y: 50 })}
                style={{ '--lens-x': `${lens.x}%`, '--lens-y': `${lens.y}%` } as React.CSSProperties}
              >
                <img src="/home-vectorize-before.png" alt="手绘咖啡店原始图片" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                <div className="pointer-events-none absolute inset-0" style={{ clipPath: `circle(25% at ${lens.x}% ${lens.y}%)` }}>
                  <CafeVectorArtwork />
                </div>
                <div className="pointer-events-none absolute h-[50%] w-[50%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sky-400 shadow-[0_0_0_9999px_rgba(15,23,42,0.04),0_0_22px_rgba(14,165,233,.45)]" style={{ left: `${lens.x}%`, top: `${lens.y}%` }} />
                <span className="absolute bottom-3 left-3 rounded bg-background/90 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">原始位图</span>
                <span className="absolute bottom-3 right-3 rounded bg-background/90 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">矢量化预览</span>
                <input
                  aria-label="移动矢量预览区域"
                  type="range" min="0" max="100" value={lens.x}
                  onChange={(event) => setLens((point) => ({ ...point, x: Number(event.target.value) }))}
                  className="absolute bottom-0 left-0 h-1 w-full cursor-ew-resize appearance-none bg-transparent opacity-0 focus:opacity-100"
                />
              </div>
              <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-[11px] text-muted sm:px-5">
                <span>左侧为原始纹理，圆形区域展示简化矢量路径</span><span className="hidden sm:inline">交互示例</span>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8 lg:px-12 lg:py-11">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.18em] text-sky-800 dark:text-sky-300">A growing creative community</p>
              <h2 className="text-xl font-semibold sm:text-2xl">一个持续成长的创作社区</h2>
            </div>
            <span className="hidden text-xs text-muted sm:block">平台实时概览</span>
          </div>
          <div className="grid grid-cols-2 border-y border-border md:grid-cols-4">
            {metrics.map(({ label, value, icon: Icon }, index) => (
              <div key={label} className={`py-4 sm:py-5 md:px-5 ${index < 3 ? 'md:border-r md:border-border' : ''} ${index % 2 === 0 ? 'border-r border-border' : ''} ${index < 2 ? 'border-b border-border md:border-b-0' : ''} first:md:pl-0`}>
                <div className="mb-2 flex items-center gap-2 text-xs text-muted"><Icon className="h-4 w-4 text-sky-700 dark:text-sky-300" />{label}</div>
                <div className="text-3xl font-semibold tabular-nums tracking-tight sm:text-4xl">{value == null ? '—' : value.toLocaleString()}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted">活跃用户按近 7 天统计；当前统计接口未提供单日活跃用户数据。</p>
          <div className="mt-7 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
            <TrendPanel title="平台近期使用趋势" subtitle="按日统计的转换任务" series={[
              { name: '图片转 SVG', values: stats?.last7DaysConvert ?? stats?.last7DaysConversions ?? [], color: 'var(--primary)' },
              { name: 'AI 放大', values: stats?.last7DaysUpscale ?? [], color: 'var(--chart-2, #4b8cf5)' },
            ]} />
            <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="mb-1 text-sm font-semibold">社区互动也在发生</div>
              <div className="text-xs text-muted">作品发布、评论与收藏共同构成创作社区。</div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <MiniStat label="今日作品" value={stats?.todayPosts} />
                <MiniStat label="今日转换" value={stats?.todayConversions} />
                <MiniStat label="今日评论" value={stats?.todayComments} />
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-card">
          <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
            <div className="mb-6 max-w-2xl">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-sky-800 dark:text-sky-300">Inside the platform</p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">从像素识别，到可以继续创作的图形</h2>
              <p className="mt-2 text-sm leading-6 text-muted">把图像处理、矢量结构和在线创作工具连接起来，让结果更清晰，也更容易修改和分享。</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Capability icon={Shapes} index="01 / VECTOR" title="图片转 SVG" description="从位图中提取形状轮廓，生成可缩放、可继续编辑的 SVG 图形。" diagram="curve" />
              <Capability icon={ScanLine} index="02 / UPSCALE" title="AI 图片放大" description="提升图像尺寸与细节表现，为展示和后续创作准备更清晰的素材。" diagram="pixels" />
              <Capability icon={PenTool} index="03 / EDIT" title="SVG 在线编辑" description="在画布中继续调整路径、形状与图层，让矢量结果贴合创作需要。" diagram="nodes" />
              <Capability icon={ImageIcon} index="04 / EXPORT" title="格式转换与导出" description="在常见图像与矢量格式之间转换，便于预览、使用和分享。" diagram="export" />
              <Capability icon={Layers3} index="05 / CANVAS" title="SVG 画板创作" description="使用在线画板绘制和整理图形，沉淀为自己的矢量作品。" diagram="canvas" />
              <Capability icon={FolderOpen} index="06 / LIBRARY" title="个人文件管理" description="集中查看转换结果和已保存文件，继续编辑或整理创作素材。" diagram="library" />
              <Capability icon={Compass} index="07 / COMMUNITY" title="社区作品交流" description="发布作品、浏览他人创作，并通过评论与互动交换灵感。" diagram="community" />
              <Capability icon={Activity} index="08 / ACTIVITY" title="平台数据概览" description="查看用户、作品和转换数据，了解平台与创作社区的近期动态。" diagram="metrics" />
            </div>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-[1440px] justify-between px-5 py-5 text-xs text-muted sm:px-8 lg:px-12"><span>Vector Graphics</span><span>矢量创作与分享平台</span></footer>
    </div>
  );
}

function Feature({ icon: Icon, title, detail }: { icon: React.ComponentType<{ className?: string }>; title: string; detail: string }) {
  return <div className="border-t border-border pt-3"><Icon className="mb-2 h-4 w-4 text-sky-700 dark:text-sky-300" /><div className="text-sm font-semibold">{title}</div><div className="mt-1 text-xs text-muted">{detail}</div></div>;
}

function QuickLink({ href, icon: Icon, title, detail }: { href: string; icon: React.ComponentType<{ className?: string }>; title: string; detail: string }) {
  return <Link href={href} className="group flex items-center gap-3 rounded-lg border border-border bg-card/70 px-3 py-3 transition hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
    <Icon className="h-4 w-4 shrink-0 text-sky-800 dark:text-sky-300" />
    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{title}</span><span className="mt-0.5 block truncate text-[11px] text-muted">{detail}</span></span>
    <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
  </Link>;
}

function MiniStat({ label, value }: { label: string; value?: number }) {
  return <div className="rounded-lg bg-muted/10 px-3 py-3"><div className="text-xl font-semibold tabular-nums">{value == null ? '—' : value.toLocaleString()}</div><div className="mt-1 text-[11px] text-muted">{label}</div></div>;
}

function TrendPanel({ title, subtitle, series }: { title: string; subtitle: string; series: { name: string; values: { date: string; count: number }[]; color: string }[] }) {
  const hasData = series.some((line) => line.values.length > 0);
  const points = (values: { date: string; count: number }[]) => {
    if (!values.length) return '';
    const max = Math.max(1, ...values.map((item) => item.count));
    return values.map((item, index) => `${values.length === 1 ? 50 : 8 + (index / (values.length - 1)) * 84},${88 - (item.count / max) * 68}`).join(' ');
  };
  return <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3"><div><div className="text-sm font-semibold">{title}</div><div className="mt-1 text-xs text-muted">{subtitle}</div></div><Activity className="h-4 w-4 text-sky-700 dark:text-sky-300" /></div>
    <div className="relative mt-4 h-36 overflow-hidden rounded-lg bg-muted/10">
      {hasData ? <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={title}>
        {[20, 43, 66, 89].map((y) => <line key={y} x1="5" x2="95" y1={y} y2={y} stroke="currentColor" className="text-border" strokeWidth=".6" />)}
        {series.map((line) => line.values.length > 0 && <polyline key={line.name} points={points(line.values)} fill="none" stroke={line.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
      </svg> : <div className="flex h-full items-center justify-center text-xs text-muted">暂无趋势数据</div>}
    </div>
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">{series.filter((line) => line.values.length > 0).map((line) => <div key={line.name} className="flex items-center gap-2 text-[11px] text-muted"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: line.color }} />{line.name}</div>)}</div>
  </div>;
}

function Capability({ icon: Icon, index, title, description, diagram }: { icon: React.ComponentType<{ className?: string }>; index: string; title: string; description: string; diagram: 'curve' | 'pixels' | 'nodes' | 'export' | 'canvas' | 'library' | 'community' | 'metrics' }) {
  const [visible, setVisible] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = cardRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <article ref={cardRef} className="overflow-hidden rounded-xl border border-border bg-background">
    <div className="flex h-36 items-center justify-center border-b border-border bg-muted/10 text-sky-800 dark:text-sky-300">
      <div className={`transition-opacity duration-300 ${visible ? 'opacity-100' : 'opacity-0'}`}>
        <CapabilityDiagram type={diagram} active={visible} />
      </div>
    </div>
    <div className="p-4 sm:p-5"><div className="mb-3 flex items-center gap-2"><Icon className="h-4 w-4 text-sky-700 dark:text-sky-300"/><span className="font-mono text-[10px] tracking-wider text-primary">{index}</span></div><h3 className="text-base font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div>
  </article>;
}

function CapabilityDiagram({ type, active }: { type: 'curve' | 'pixels' | 'nodes' | 'export' | 'canvas' | 'library' | 'community' | 'metrics'; active: boolean }) {
  if (type === 'pixels') return <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <span key={i} className={`h-3 w-3 rounded-[3px] bg-primary/70 transition-all duration-500 ${active ? 'scale-100 opacity-80' : 'scale-50 opacity-0'}`} style={{ transitionDelay: `${i * 35}ms` }} />)}</div>;
  if (type === 'curve') return <svg viewBox="0 0 220 100" className="h-24 w-56" aria-hidden="true"><path d="M22 75 C55 75 61 24 108 24 S159 75 198 30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="280" strokeDashoffset={active ? 0 : 280} className="transition-[stroke-dashoffset] duration-1000 ease-out"/><path d="M108 24L80 15M108 24l28 12" stroke="currentColor" strokeDasharray="4 5" opacity={active ? .6 : 0} className="transition-opacity delay-500 duration-500"/><circle cx="108" cy="24" r="4" fill="var(--background)" stroke="currentColor" strokeWidth="2" className={`transition-opacity delay-700 duration-500 ${active ? 'opacity-100' : 'opacity-0'}`} /></svg>;
  if (type === 'nodes') return <svg viewBox="0 0 220 100" className="h-24 w-56" aria-hidden="true"><path d="M30 70L77 28L121 65L171 22L196 70Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="360" strokeDashoffset={active ? 0 : 360} className="transition-[stroke-dashoffset] duration-1000"/>{[[30,70],[77,28],[121,65],[171,22],[196,70]].map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r="5" fill="var(--background)" stroke="currentColor" strokeWidth="2" className={`transition-all duration-300 ${active ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`} style={{ transformOrigin: `${cx}px ${cy}px`, transitionDelay: `${500 + i * 100}ms` }} />)}</svg>;
  if (type === 'export') return <div className="flex items-center gap-2" aria-hidden="true">{['PNG','SVG','PDF'].map((label,i)=><div key={label} className={`rounded-md border border-current px-3 py-2 font-mono text-xs transition-all duration-500 ${active ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`} style={{ transitionDelay: `${i * 180}ms` }}>{label}</div>)}</div>;
  if (type === 'canvas') return <svg viewBox="0 0 220 100" className="h-24 w-56" aria-hidden="true"><rect x="30" y="15" width="160" height="70" rx="5" fill="none" stroke="currentColor" strokeDasharray="8 5"/><path d="M53 66L86 35L112 58L145 28L170 65Z" fill="currentColor" fillOpacity={active ? '.2' : '0'} stroke="currentColor" strokeWidth="2.5" strokeDasharray="300" strokeDashoffset={active ? 0 : 300} className="transition-all duration-1000"/></svg>;
  if (type === 'library') return <div className="flex items-end gap-2" aria-hidden="true">{[56,76,48,68].map((height,i)=><div key={i} className={`w-8 rounded-t-md border border-current bg-sky-500/10 transition-all duration-500 ${active ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`} style={{ height, transitionDelay: `${i * 140}ms` }} />)}</div>;
  if (type === 'community') return <div className="flex -space-x-3" aria-hidden="true">{['bg-primary/80','bg-sky-600/70','bg-emerald-600/70','bg-orange-500/70'].map((tone,i)=><div key={i} className={`h-12 w-12 rounded-full border-4 border-background ${tone} transition-all duration-500 ${active ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} style={{ transitionDelay: `${i * 150}ms` }} />)}</div>;
  return <svg viewBox="0 0 220 100" className="h-24 w-56" aria-hidden="true"><path d="M25 78L65 56L105 66L145 30L195 42" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="240" strokeDashoffset={active ? 0 : 240} className="transition-[stroke-dashoffset] duration-1000"/>{[[25,78],[65,56],[105,66],[145,30],[195,42]].map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r="4" fill="var(--background)" stroke="currentColor" strokeWidth="2" className={`transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`} style={{ transitionDelay: `${700 + i * 80}ms` }} />)}</svg>;
}

function CafeVectorArtwork() {
  return (
    <svg viewBox="0 0 1024 1024" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-label="咖啡店矢量化示意图">
      <rect width="1024" height="1024" fill="#f7ecd7" />
      <path d="M70 230H954V860H70z" fill="#f5dfb9" stroke="#29364a" strokeWidth="16" />
      <path d="M205 230c10-105 105-178 307-178s300 73 307 178H205z" fill="#26354b" stroke="#26354b" strokeWidth="18" />
      <path d="M454 158c-24-30 24-42 0-75m58 75c-24-30 24-42 0-75m58 75c-24-30 24-42 0-75" fill="none" stroke="#f6d995" strokeWidth="18" strokeLinecap="round" />
      <path d="M432 170h160l-12 55c-7 28-30 45-68 45s-61-17-68-45z" fill="#f6d995" />
      <path d="M592 186h35c34 0 34 55 0 55h-46" fill="none" stroke="#f6d995" strokeWidth="17" />
      <path d="M85 315h854v170H85z" fill="#bc593e" />
      {[165,335,505,675,845].map((x) => <path key={x} d={`M${x} 315v140q0 38 43 38t43-38V315`} fill="#d77a52" stroke="#a94c38" strokeWidth="8" />)}
      <path d="M180 503h365v300H180z" fill="#f3ba5d" stroke="#29364a" strokeWidth="16" />
      <path d="M180 650h365m-244-147v300m122-300v300" stroke="#29364a" strokeWidth="15" />
      <path d="M633 502h230v354H633z" fill="#557b6c" stroke="#29364a" strokeWidth="16" />
      <path d="M748 510v345m-107-162h209" stroke="#29364a" strokeWidth="12" />
      <circle cx="660" cy="715" r="12" fill="#f1c35b" />
      <path d="M180 820h372v50H180zm457 49h227v28H637z" fill="#a9543d" />
      <path d="M84 913h858v38H84z" fill="#d3b892" />
      <g fill="#718452" stroke="#526b42" strokeWidth="5">
        <circle cx="115" cy="562" r="52"/><circle cx="164" cy="531" r="43"/><circle cx="95" cy="630" r="45"/>
        <circle cx="899" cy="650" r="54"/><circle cx="846" cy="622" r="45"/><circle cx="918" cy="721" r="48"/>
        <circle cx="402" cy="847" r="28"/><circle cx="450" cy="830" r="25"/><circle cx="500" cy="850" r="30"/>
      </g>
      <g fill="none" stroke="#29364a" strokeWidth="12" strokeLinecap="round"><path d="M104 576v288m795-218v212M114 740l-58-52m54 104 62-50m728-86 47-48m-43 112-54-44"/></g>
      <path d="M51 866h116l-12 58H62zm787 42h126l-15 51H849z" fill="#bd6244" stroke="#29364a" strokeWidth="10" />
    </svg>
  );
}
