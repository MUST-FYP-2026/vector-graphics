'use client';

import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  /** 顶部大标题，如"确认删除" */
  title: string;
  /** 中间主体，如作品名 */
  message: string;
  /** 次要说明，如"此操作不可恢复" */
  hint?: string;
  /** 可选缩略图 */
  thumbnailUrl?: string;
  /** 确认按钮文案 */
  confirmText?: string;
  /** 取消按钮文案 */
  cancelText?: string;
  /** 确认按钮是否危险（红色） */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * 通用确认弹窗（平台风格）。
 * 替代浏览器原生 confirm()。
 *
 * 布局：顶部标题 + 中间内容 + 底部两个按钮。
 */
export function ConfirmDialog({
  open,
  title,
  message,
  hint,
  thumbnailUrl,
  confirmText = '确定',
  cancelText = '取消',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  // Esc 关闭
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[400] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
      onClick={onCancel}
    >
      <div
        className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部标题 */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            {danger && (
              <div className="w-9 h-9 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4 text-red-400" />
              </div>
            )}
            <h3 className="font-semibold text-white text-base">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="p-1 rounded text-white/40 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 中间内容 */}
        <div className="px-6 pb-5">
          {thumbnailUrl && (
            <div className="mb-4 rounded-lg overflow-hidden bg-black/40 border border-white/5 flex items-center justify-center p-2">
              <img
                src={thumbnailUrl}
                alt="预览"
                className="max-h-40 object-contain"
              />
            </div>
          )}
          <p className="text-sm text-white/90 break-all">{message}</p>
          {hint && (
            <p className="text-xs text-white/40 mt-2">{hint}</p>
          )}
        </div>

        {/* 底部按钮 */}
        <div className="px-6 pb-6 flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white/80 text-sm hover:bg-white/10 transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              danger
                ? 'bg-red-500 text-white hover:bg-red-500/90'
                : 'bg-[#f9cf00] text-black hover:bg-[#f9cf00]/90'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}