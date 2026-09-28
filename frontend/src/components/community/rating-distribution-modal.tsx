'use client';

import type { RatingStats } from '@/types/api';
import { X, Star } from 'lucide-react';

interface Props {
  stats: RatingStats;
  onClose: () => void;
}

/**
 * 评分分布弹窗（参考图三）
 */
export function RatingDistributionModal({ stats, onClose }: Props) {
  const maxCount = Math.max(1, ...Object.values(stats.distribution));

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-8 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h3 className="text-lg font-semibold">评分分布</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* 综合评分 */}
          <div className="flex items-end gap-6 mb-8">
            <div>
              <div className="text-5xl font-bold text-[#f9cf00] leading-none">
                {stats.averageScore.toFixed(1)}
              </div>
              <div className="text-xs text-white/40 mt-2">/ 10</div>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-0.5 mb-2">
                {[1,2,3,4,5,6,7,8,9,10].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(stats.averageScore)
                        ? 'fill-[#f9cf00] text-[#f9cf00]'
                        : 'text-white/15'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-white/60">
                {stats.totalCount} 人评分
                {stats.commentCount > 0 && ` · ${stats.commentCount} 人留了简评`}
              </p>
            </div>
          </div>

          {/* 分布条形图 */}
          <div>
            <p className="text-xs text-white/60 mb-4">分数分布</p>
            <div className="space-y-2">
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => {
                const count = stats.distribution[String(n)] ?? 0;
                const pct = (count / maxCount) * 100;
                return (
                  <div key={n} className="flex items-center gap-3">
                    <span className="w-6 text-xs text-white/60 text-right">{n}</span>
                    <div className="flex-1 h-5 rounded bg-white/5 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#f9cf00] to-[#ffb800] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-xs text-white/60 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}