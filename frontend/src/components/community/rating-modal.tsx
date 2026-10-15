'use client';

import { confirm } from '@/lib/confirm-store';

import { useState } from 'react';
import type { Rating } from '@/types/api';
import { X, Star, Loader2 } from 'lucide-react';

interface Props {
  /** 已有评分（编辑模式），没有就是新建 */
  existing: Rating | null;
  onSubmit: (data: { score: number; recommend: string; content?: string }) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}

/**
 * 评分弹窗（参考图四，删除了"游玩状态"和"剧透等级"）
 */
export function RatingModal({ existing, onSubmit, onDelete, onClose }: Props) {
  const [score, setScore] = useState(existing?.score ?? 8);
  const [recommend, setRecommend] = useState(existing?.recommend ?? 'neutral');
  const [content, setContent] = useState(existing?.content ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ score, recommend, content: content.trim() || undefined });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-8 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#15161a] border border-white/10 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <h3 className="text-lg font-semibold">撰写评分</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 内容 */}
        <div className="p-5 space-y-5">
          {/* 推荐程度 */}
          <div>
            <label className="block text-xs text-[#f2f2f2]/60 mb-2">推荐程度</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'recommend',     label: '推荐',   color: 'text-green-400' },
                { key: 'neutral',       label: '一般',   color: 'text-white/70' },
                { key: 'not_recommend', label: '不推荐', color: 'text-red-400' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setRecommend(opt.key)}
                  className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                    recommend === opt.key
                      ? 'bg-[#f9cf00] text-black font-medium'
                      : `bg-white/5 border border-white/10 ${opt.color} hover:bg-white/10`
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 分数 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-[#f2f2f2]/60">总分（1-10）</label>
              <span className="text-2xl font-bold text-[#f9cf00]">{score}</span>
            </div>
            <input
              type="range"
              min={1} max={10} step={1}
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              className="w-full h-1 cursor-pointer"
              style={{ accentColor: '#f9cf00' }}
            />
            <div className="flex items-center justify-between mt-1 text-xs text-white/30">
              <span>1</span>
              <div className="flex gap-0.5">
                {[1,2,3,4,5,6,7,8,9,10].map((n) => (
                  <Star
                    key={n}
                    className={`w-3.5 h-3.5 ${n <= score ? 'fill-[#f9cf00] text-[#f9cf00]' : 'text-white/20'}`}
                  />
                ))}
              </div>
              <span>10</span>
            </div>
          </div>

          {/* 简评 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-[#f2f2f2]/60">简评</label>
              <span className="text-[10px] text-white/40">最多 1314 字</span>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, 1314))}
              rows={4}
              placeholder="写下你对这个作品的感受（可选）"
              className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00] transition-colors resize-none"
            />
            <p className="text-[10px] text-white/40 text-right mt-1">
              {content.length} / 1314
            </p>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="border-t border-white/5 px-5 py-4 flex items-center justify-between gap-2">
          <div>
            {existing && onDelete && (
              <button
                onClick={async () => {
                  const ok = await confirm({
                    title: '删除评分',
                    message: '确认删除你的评分？',
                    danger: true,
                    confirmText: '删除',
                  });
                  if (!ok) return;
                  await onDelete();
                }}
                className="px-3 py-2 rounded-lg text-xs text-red-400 hover:bg-red-500/10 transition-colors"
              >
                删除评分
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-sm text-white/80 transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#f9cf00] text-black font-medium text-sm hover:bg-[#e6bf00] disabled:opacity-60 transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              提交评分
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}