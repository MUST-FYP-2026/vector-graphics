'use client';

import { useEffect, useState } from 'react';
import { getStatsOverview } from '@/lib/api/stats';
import type { StatsOverview, DailyCount } from '@/types/api';

/**
 * 平台统计条：4 个数字卡 + 近 7 天柱状图。
 */
export function StatsBanner() {
  const [stats, setStats] = useState<StatsOverview | null>(null);

  useEffect(() => {
    getStatsOverview().then(setStats).catch(() => {});
  }, []);

  if (!stats) return null;

  const cards = [
    { label: '总用户数', value: stats.totalUsers, icon: '👥' },
    { label: '总转换数', value: stats.totalConversions, icon: '🔄' },
    { label: '总作品数', value: stats.totalPosts, icon: '🎨' },
    { label: '今日新增作品', value: stats.todayPosts, icon: '✨' },
  ];

  const maxCount = Math.max(1, ...stats.last7Days.map((d) => d.count));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-4">
      <div className="grid grid-cols-2 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="glass-card p-4">
            <div className="text-2xl mb-1">{c.icon}</div>
            <div className="text-2xl font-bold text-[#f9cf00]">{c.value}</div>
            <div className="text-xs text-white/50 mt-1">{c.label}</div>
          </div>
        ))}
      </div>

      <div className="glass-card p-5 flex flex-col">
        <div className="text-sm font-medium mb-4">近 7 天作品趋势</div>
        <div className="flex-1 flex items-end justify-around gap-2 min-h-[100px]">
          {stats.last7Days.map((d: DailyCount) => {
            const h = (d.count / maxCount) * 100;
            return (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] text-[#f9cf00]">{d.count || ''}</span>
                <div
                  className="w-full rounded-t bg-gradient-to-t from-[#f9cf00]/40 to-[#f9cf00] transition-all"
                  style={{ height: `${Math.max(h, 3)}%` }}
                />
                <span className="text-[10px] text-white/40">{d.date}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}