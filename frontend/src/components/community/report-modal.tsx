'use client';

import { useState } from 'react';
import { Flag, X, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { createReport } from '@/lib/api/community';
import { toast } from '@/lib/toast-store';

const REPORT_CATEGORIES = [
  '侵权 / 盗用他人原创作品',
  '垃圾广告 / 恶意引流刷屏',
  '低俗色情 / 违法违规不良信息',
  '人身攻击 / 恶意引战或不友善言论',
  '其他违规或不当内容',
];

interface ReportModalProps {
  targetType: 'POST' | 'COMMENT';
  targetId: number;
  targetTitle?: string;
  onClose: () => void;
}

/**
 * 作品/评论举报弹窗组件。
 * 支持快捷原因分类选择与补充详细描述，提交后进入管理后台举报审核队列。
 */
export function ReportModal({
  targetType,
  targetId,
  targetTitle,
  onClose,
}: ReportModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(REPORT_CATEGORIES[0]);
  const [detail, setDetail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!selectedCategory && !detail.trim()) {
      toast.error('请选择或填写举报原因');
      return;
    }

    const combinedReason = detail.trim()
      ? `【${selectedCategory}】${detail.trim()}`
      : `【${selectedCategory}】`;

    setSubmitting(true);
    try {
      await createReport({
        targetType,
        targetId,
        reason: combinedReason.slice(0, 500),
      });
      toast.success('举报已提交，管理员核实后将通过系统通知向您反馈');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '提交举报失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#15161a] border border-white/10 p-6 shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/5 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* 标题区 */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
            <Flag className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 pr-6">
            <h3 className="text-base font-bold text-white">
              举报{targetType === 'POST' ? '作品' : '评论'}
            </h3>
            {targetTitle && (
              <p className="text-xs text-white/50 truncate mt-0.5">
                目标：{targetType === 'POST' ? `《${targetTitle}》` : `「${targetTitle}」`}
              </p>
            )}
          </div>
        </div>

        {/* 选择举报原因分类 */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-white/70 mb-2">
            请选择违规类型
          </label>
          <div className="space-y-2">
            {REPORT_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-xs transition-all ${
                    active
                      ? 'bg-[#f9cf00]/10 border-[#f9cf00]/50 text-[#f9cf00] font-medium'
                      : 'bg-white/[0.03] border-white/10 text-white/75 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span>{cat}</span>
                  {active && <CheckCircle2 className="w-4 h-4 text-[#f9cf00] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 补充说明 */}
        <div className="mb-5">
          <label className="block text-xs font-medium text-white/70 mb-1.5">
            补充说明（选填）
          </label>
          <textarea
            value={detail}
            onChange={(e) => setDetail(e.target.value.slice(0, 400))}
            rows={3}
            maxLength={400}
            placeholder="请提供具体违规描述、原作链接或其他核实线索，帮助管理员更快处理..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/30 outline-none focus:border-[#f9cf00]/60 transition-colors resize-none leading-relaxed"
          />
          <div className="flex items-center justify-between mt-1 text-[11px] text-white/35">
            <span className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-amber-400/70" />
              审核结果将通过站内系统通知告知
            </span>
            <span>{detail.length} / 400</span>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-xs text-white/80 transition-colors"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                提交中...
              </>
            ) : (
              <>
                <Flag className="w-3.5 h-3.5" />
                提交举报
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
