'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { toastStore, type ToastItem } from '@/lib/toast-store';

/**
 * 全局 Toast 容器。
 * <p>
 * 挂在根布局，订阅 toastStore 的状态，显示在页面顶部中间。
 */
export function ToastContainer() {
  const [items, setItems] = useState<ToastItem[]>(() => toastStore.getSnapshot());

  useEffect(() => {
    return toastStore.subscribe(setItems);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[500] flex flex-col items-center gap-2 pointer-events-none">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-center gap-3 px-5 py-3 rounded-xl bg-[#15161a]/95 border border-white/10 shadow-2xl backdrop-blur-md pointer-events-auto"
        >
          {item.type === 'success' && (
            <CheckCircle2 className="w-5 h-5 text-[#f9cf00] shrink-0" />
          )}
          {item.type === 'error' && (
            <XCircle className="w-5 h-5 text-red-400 shrink-0" />
          )}
          {item.type === 'info' && (
            <Info className="w-5 h-5 text-blue-400 shrink-0" />
          )}
          <span className="text-sm text-white/90 max-w-[400px] break-words">
            {item.message}
          </span>
        </div>
      ))}
    </div>
  );
}