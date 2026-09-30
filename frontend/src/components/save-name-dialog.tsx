'use client';

import { useEffect, useRef, useState } from 'react';
import { X, Check } from 'lucide-react';

interface SaveNameDialogProps {
  open: boolean;
  /** 默认文件名（含扩展名），如 photo.svg */
  defaultName: string;
  /** 标题，如"保存到我的文件" / "下载 SVG" */
  title: string;
  /** 确认按钮文案 */
  confirmText?: string;
  /** 是否显示为"保存"模式（选填，默认同标题） */
  onConfirm: (finalName: string) => void;
  onCancel: () => void;
}

/**
 * 命名对话框。用户点"下载"或"保存到我的文件"时弹出，
 * 让用户确认/修改文件名；不改就用默认值。
 */
export function SaveNameDialog({
  open,
  defaultName,
  title,
  confirmText = '确定',
  onConfirm,
  onCancel,
}: SaveNameDialogProps) {
  const [value, setValue] = useState(defaultName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setValue(defaultName);
      setTimeout(() => {
        inputRef.current?.focus();
        // 选中主干部分（不含扩展名），方便直接改名
        const dotIdx = defaultName.lastIndexOf('.');
        if (dotIdx > 0) {
          inputRef.current?.setSelectionRange(0, dotIdx);
        } else {
          inputRef.current?.select();
        }
      }, 30);
    }
  }, [open, defaultName]);

  if (!open) return null;

  const handleConfirm = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirm();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  };
  return (
    <div
      className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
      onClick={onCancel}
    >
      <div
        className="bg-[#15161a] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-semibold text-white text-sm">{title}</h3>
          <button
            onClick={onCancel}
            className="p-1 rounded text-white/50 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <label className="block text-xs text-white/50 mb-2">文件名</label>
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-[#f9cf00]/50"
            placeholder="请输入文件名"
          />
          <p className="text-xs text-white/40 mt-2">
            直接回车或点确定使用此名称
          </p>
        </div>

        <div className="px-5 py-4 border-t border-white/10 flex gap-2 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 text-sm hover:bg-white/10 transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleConfirm}
            disabled={!value.trim()}
            className="px-4 py-2 rounded-lg bg-[#f9cf00] text-black text-sm font-medium hover:bg-[#f9cf00]/90 disabled:opacity-30 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" /> {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}