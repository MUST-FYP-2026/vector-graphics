'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getStatsOverview } from '@/lib/api/stats';
import { assetUrl } from '@/lib/api/client';
import type { StatsOverview, DailyCount, TopCreator } from '@/types/api';
import { Users, Palette, RefreshCw, MessageCircle, Star, Heart, ThumbsUp, Loader2, Crown } from 'lucide-react';
import { FeatureIntroModal, FEATURE_DETAILS } from '@/components/feature-intro';

type IconProps = { className?: string };

export function StatsBanner() {
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFeature, setActiveFeature] = useState<string | null>(null);

  useEffect(() => {
    getStatsOverview()
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) {
    return (
      <div className="flex items-center justify-center py-16 text-white/40">
<div className='bg-black/80 p-2 text-xs text-red-500'></div>
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> 加载统计...
      </div>
    );
  }

  const totalEngagement =
    stats.totalLikes + stats.totalFavorites + stats.totalComments + stats.totalRatings;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6">
      {/* ==================== 左侧：平台介绍 ==================== */}
      <aside className="glass-card p-6 flex flex-col gap-5">
        <div>
          <h2 className="text-2xl font-bold mb-2">平台概览</h2>
          <p className="text-sm text-[#f2f2f2]/60 leading-relaxed">
            Vector Graphics 是一站式矢量图形创作社区。上传图片转 SVG、AI 智能放大、分享创作、互动评分。
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-[#f2f2f2]/40 uppercase tracking-wider">核心能力</p>
          {[
            { key: 'svg',       label: '图片转 SVG', desc: '位图矢量化' },
            { key: 'upscale',   label: 'AI 放大',    desc: 'Real-ESRGAN 超分' },
            { key: 'community', label: '社区广场',   desc: '发布 / 互动 / 评分' },
            { key: 'files',     label: '文件管理',   desc: '批量管理我的作品' },
          ].map((item) => (
            <div
              key={item.key}
              onClick={() => setActiveFeature(item.key)}
              className="px-4 py-3 rounded-lg bg-white/5 border border-white/10 hover:border-[#f9cf00]/40 hover:bg-white/10 transition-all group cursor-pointer"
            >
              <p className="text-sm font-medium group-hover:text-[#f9cf00] transition-colors">
                {item.label}
              </p>
              <p className="text-xs text-white/40 mt-0.5">
                {item.desc} · <span className="group-hover:text-[#f9cf00] transition-colors">介绍 →</span>
              </p>
            </div>
          ))}
        </div>

        <div className="mt-auto pt-5 border-t border-white/5">
          <p className="text-xs text-[#f2f2f2]/40 uppercase tracking-wider mb-3">活跃度</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="px-3 py-2.5 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/20">
              <div className="text-xl font-bold text-[#f9cf00]">{stats.activeUsers7d}</div>
              <div className="text-xs text-white/50 mt-0.5">近 7 天活跃</div>
            </div>
            <div className="px-3 py-2.5 rounded-lg bg-white/5 border border-white/10">
              <div className="text-xl font-bold text-white/90">{stats.todayConversions}</div>
              <div className="text-xs text-white/50 mt-0.5">今日转换</div>
            </div>
          </div>
        </div>
      </aside>

      {/* ==================== 右侧：数据统计 ==================== */}
      <section className="space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <NumberCard icon={Users} label="总用户" value={stats.totalUsers} accent="purple" />
          <NumberCard icon={Palette} label="总作品" value={stats.totalPosts} accent="yellow" />
          <NumberCard icon={RefreshCw} label="总转换" value={stats.totalConversions} accent="blue" />
          <NumberCard icon={MessageCircle} label="总评论" value={stats.totalComments} accent="green" />
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-sm font-medium">转换量趋势</div>
              <div className="text-xs text-white/40 mt-0.5">图片转SVG / AI放大</div>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <Legend color="#f9cf00" label="图片转SVG" />
              <Legend color="#3b82f6" label="AI放大" />
              <Legend color="#10b981" label="SVG转PNG" />
            </div>
          </div>
          <LineChart stats={stats} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_1.2fr] gap-5">
          <div className="glass-card p-5">
            <div className="text-sm font-medium mb-4">互动总览</div>
            <div className="space-y-3">
              <MetricRow icon={ThumbsUp} label="点赞" value={stats.totalLikes} colorClass="text-[#f9cf00]" />
              <MetricRow icon={Heart} label="收藏" value={stats.totalFavorites} colorClass="text-red-400" />
              <MetricRow icon={MessageCircle} label="评论" value={stats.totalComments} colorClass="text-blue-400" />
              <MetricRow icon={Star} label="评分" value={stats.totalRatings} colorClass="text-purple-400" />
              <div className="pt-3 mt-3 border-t border-white/5 flex items-center justify-between">
                <span className="text-xs text-white/50">总互动量</span>
                <span className="text-lg font-bold text-[#f9cf00]">{totalEngagement}</span>
              </div>
            </div>
          </div>

          <div className="glass-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Crown className="w-4 h-4 text-[#f9cf00]" />
              <span className="text-sm font-medium">创作榜 Top 5</span>
            </div>
            {stats.topCreators.length === 0 ? (
              <div className="py-8 text-center text-white/30 text-sm">暂无数据</div>
            ) : (
              <div className="space-y-2">
                {stats.topCreators.map((u: TopCreator, idx: number) => (
                  <Link
                    key={u.id}
                    href={`/profile/${u.username}`}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    <span className={`w-5 text-center text-xs font-bold ${
                      idx === 0 ? 'text-[#f9cf00]' :
                      idx === 1 ? 'text-gray-300' :
                      idx === 2 ? 'text-amber-600' : 'text-white/40'
                    }`}>
                      {idx + 1}
                    </span>
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#f9cf00] to-[#ff9500] flex items-center justify-center text-black text-xs font-bold overflow-hidden shrink-0">
                      {u.avatarUrl ? (
                        <img src={assetUrl(u.avatarUrl)} alt="" className="w-full h-full object-cover" />
                      ) : (
                        u.username[0].toUpperCase()
                      )}
                    </div>
                    <span className="flex-1 text-sm truncate">{u.username}</span>
                    <span className="text-xs text-white/50">{u.postCount} 作品</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {activeFeature && FEATURE_DETAILS[activeFeature] && (
        <FeatureIntroModal
          feature={FEATURE_DETAILS[activeFeature]}
          onClose={() => setActiveFeature(null)}
        />
      )}
    </div>
  );
}

// ==================== 子组件 ====================

const ACCENT_MAP = {
  purple: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
  yellow: { bg: 'bg-[#f9cf00]/10', text: 'text-[#f9cf00]', border: 'border-[#f9cf00]/20' },
  blue:   { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/20' },
  green:  { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/20' },
};

function NumberCard({ icon: Icon, label, value, accent }: {
  icon: React.ComponentType<IconProps>;
  label: string;
  value: number;
  accent: keyof typeof ACCENT_MAP;
}) {
  const style = ACCENT_MAP[accent];
  return (
    <div className={`glass-card p-4 border ${style.border}`}>
      <div className={`w-8 h-8 rounded-lg ${style.bg} flex items-center justify-center mb-2`}>
        <Icon className={`w-4 h-4 ${style.text}`} />
      </div>
      <div className={`text-2xl font-bold ${style.text}`}>
        {value.toLocaleString()}
      </div>
      <div className="text-xs text-white/50 mt-1">{label}</div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-white/60">
      <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function MetricRow({ icon: Icon, label, value, colorClass }: {
  icon: React.ComponentType<IconProps>;
  label: string;
  value: number;
  colorClass: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Icon className={`w-4 h-4 ${colorClass}`} />
      <span className="flex-1 text-sm text-white/70">{label}</span>
      <span className="text-sm font-medium">{value.toLocaleString()}</span>
    </div>
  );
}

function BarChart({
  days, users, conversions,
}: {
  days: DailyCount[];
  users: DailyCount[];
  conversions: DailyCount[];
}) {
  const maxVal = Math.max(
    1,
    ...days.map((d) => d.count),
    ...users.map((d) => d.count),
    ...conversions.map((d) => d.count)
  );

  return (
    <div className="flex items-end justify-around gap-2 h-48 pb-8 relative">
      {[0.25, 0.5, 0.75, 1].map((p) => (
        <div
          key={p}
          className="absolute left-0 right-0 border-t border-white/5"
          style={{ bottom: `${p * 100}%` }}
        />
      ))}

      {days.map((d, i) => (
        <div key={d.date} className="flex-1 flex flex-col items-center gap-1 relative z-10">
          <div className="flex items-end gap-0.5 h-36">
            <Bar value={d.count} max={maxVal} color="#f9cf00" />
            <Bar value={users[i]?.count ?? 0} max={maxVal} color="#8b5cf6" />
            <Bar value={conversions[i]?.count ?? 0} max={maxVal} color="#3b82f6" />
          </div>
          <span className="text-[10px] text-white/40 mt-1">{d.date}</span>
        </div>
      ))}
    </div>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const h = (value / max) * 100;
  return (
    <div
      className="w-2 rounded-t transition-all hover:opacity-80"
      style={{
        height: `${Math.max(h, value > 0 ? 4 : 1)}%`,
        backgroundColor: color,
        minHeight: '2px',
      }}
      title={String(value)}
    />
  );
}
const LineChart = ({ stats }: { stats: any }) => {
  const [mode, setMode] = useState<'day' | 'month'>('day');
  const [animKey, setAnimKey] = useState(0);
  const [hovered, setHovered] = useState<{ x: number, y: number, val: number, date: string, color: string } | null>(null);

  const toggleMode = (m: 'day' | 'month') => {
    if (m === mode) return;
    setMode(m);
    setAnimKey(prev => prev + 1);
    setHovered(null);
  };

  const dataConvert = mode === 'day' ? (stats?.last7DaysConvert ?? []) : (stats?.lastMonthsConvert ?? []);
  const dataUpscale = mode === 'day' ? (stats?.last7DaysUpscale ?? []) : (stats?.lastMonthsUpscale ?? []);
  const dataCanvasPng = mode === 'day' ? (stats?.last7DaysCanvasPng ?? []) : (stats?.lastMonthsCanvasPng ?? []);
  
  if (!dataConvert.length) return <div className="h-48 flex items-center justify-center text-white/30 text-sm">暂无数据</div>;

  const W = 500, H = 200;
  const padL = 30, padR = 20, padT = 20, padB = 40;
  const w = W - padL - padR;
  const h = H - padT - padB;

  const maxVal = Math.max(
    ...dataConvert.map((d: any) => d.count),
    ...dataUpscale.map((d: any) => d.count),
    ...dataCanvasPng.map((d: any) => d.count),
    10
  );
  
  const getX = (i: number, len: number) => padL + (i / (len - 1)) * w;
  const getY = (val: number) => padT + h - (val / maxVal) * h;

  const pathConvert = dataConvert.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataConvert.length)} ${getY(d.count)}`).join(' ');
  const pathUpscale = dataUpscale.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataUpscale.length)} ${getY(d.count)}`).join(' ');
  const pathCanvasPng = dataCanvasPng.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${getX(i, dataCanvasPng.length)} ${getY(d.count)}`).join(' ');

  return (
    <div>
      <div className="flex justify-end mb-2">
        <div className="inline-flex bg-white/5 border border-white/10 rounded-lg p-1">
          <button onClick={() => toggleMode('day')} className={`px-3 py-1 text-xs rounded ${mode === 'day' ? 'bg-[#f9cf00] text-black font-medium' : 'text-white/50 hover:text-white'}`}>每日</button>
          <button onClick={() => toggleMode('month')} className={`px-3 py-1 text-xs rounded ${mode === 'month' ? 'bg-[#f9cf00] text-black font-medium' : 'text-white/50 hover:text-white'}`}>每月</button>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <style>{`
          @keyframes draw-line {
            from { stroke-dashoffset: 2000; }
            to { stroke-dashoffset: 0; }
          }
          @keyframes fade-in {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          .line-path {
            stroke-dasharray: 2000;
            animation: draw-line 0.8s ease-out forwards;
            animation-delay: 0.4s;
          }
          .point-node {
            animation: fade-in 0.2s ease-out forwards;
            opacity: 0;
          }
        `}</style>

        {/* 网格线 */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = padT + h - ratio * h;
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
              <text x={padL - 8} y={y + 4} fill="rgba(255,255,255,0.3)" fontSize="10" textAnchor="end">
                {Math.round(ratio * maxVal)}
              </text>
            </g>
          );
        })}

        <line x1={padL} y1={padT + h} x2={W - padR} y2={padT + h} stroke="rgba(255,255,255,0.1)" />

        {dataConvert.map((d: any, i: number) => (
          <text key={i} x={getX(i, dataConvert.length)} y={H - 8} fill="rgba(255,255,255,0.5)" fontSize="10" textAnchor="middle">
            {d.date}
          </text>
        ))}

        {/* 折线 */}
        <path key={`path-svg-${animKey}`} d={pathConvert} fill="none" stroke="#FFEE00" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />
        <path key={`path-upscale-${animKey}`} d={pathUpscale} fill="none" stroke="#00E5FF" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />
        <path key={`path-canvas-${animKey}`} d={pathCanvasPng} fill="none" stroke="#00FF7F" strokeWidth="1.5" className="line-path" strokeLinecap="round" strokeLinejoin="round" />

        {/* 数据点与交互热区 */}
        {dataConvert.map((d: any, i: number) => (
          <g key={`pt-c-${animKey}-${i}`}>
            <circle cx={getX(i, dataConvert.length)} cy={getY(d.count)} r="2.5" fill="#FFEE00" stroke="#1a1c20" strokeWidth="2" className="point-node" />
            <circle 
              cx={getX(i, dataConvert.length)} cy={getY(d.count)} r="12" fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHovered({ x: getX(i, dataConvert.length), y: getY(d.count), val: d.count, date: d.date, color: '#FFEE00' })}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}
        {dataUpscale.map((d: any, i: number) => (
          <g key={`pt-u-${animKey}-${i}`}>
            <circle cx={getX(i, dataUpscale.length)} cy={getY(d.count)} r="2.5" fill="#00E5FF" stroke="#1a1c20" strokeWidth="2" className="point-node" />
            <circle 
              cx={getX(i, dataUpscale.length)} cy={getY(d.count)} r="12" fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHovered({ x: getX(i, dataUpscale.length), y: getY(d.count), val: d.count, date: d.date, color: '#00E5FF' })}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}
        {dataCanvasPng.map((d: any, i: number) => (
          <g key={`pt-cp-${animKey}-${i}`}>
            <circle cx={getX(i, dataCanvasPng.length)} cy={getY(d.count)} r="2.5" fill="#00FF7F" stroke="#1a1c20" strokeWidth="2" className="point-node" />
            <circle 
              cx={getX(i, dataCanvasPng.length)} cy={getY(d.count)} r="12" fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHovered({ x: getX(i, dataCanvasPng.length), y: getY(d.count), val: d.count, date: d.date, color: '#00FF7F' })}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}

        {/* 悬浮提示框 Tooltip */}
        {hovered && (
          <g className="pointer-events-none">
            <rect 
              x={Math.max(padL, Math.min(hovered.x - 25, W - padR - 50))} 
              y={Math.max(5, hovered.y - 38)} 
              width="50" height="26" rx="4" 
              fill="rgba(20,20,25,0.95)" stroke="rgba(255,255,255,0.15)" 
            />
            <text 
              x={Math.max(padL + 25, Math.min(hovered.x, W - padR - 25))} 
              y={Math.max(15, hovered.y - 27)} 
              fill="rgba(255,255,255,0.5)" fontSize="9" textAnchor="middle"
            >
              {hovered.date}
            </text>
            <text 
              x={Math.max(padL + 25, Math.min(hovered.x, W - padR - 25))} 
              y={Math.max(25, hovered.y - 15)} 
              fill={hovered.color} fontSize="11" fontWeight="bold" textAnchor="middle"
            >
              {hovered.val}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};

