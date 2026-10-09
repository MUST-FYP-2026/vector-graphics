'use client';

import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { confirmStore } from '@/lib/confirm-store';

/**
 * 全局 Confirm 容器。
 * <p>
 * 挂在根布局，订阅 confirmStore 状态，渲染 ConfirmDialog。
 * 支持任意地方调用 confirm({...}) 弹出。
 */
export function ConfirmContainer() {
  const [state, setState] = useState(() => confirmStore.getSnapshot());

  useEffect(() => {
    return confirmStore.subscribe(setState);
  }, []);

  const opts = state.opts;
  if (!state.open || !opts) return null;

  return (
    <ConfirmDialog
      open={true}
      title={opts.title}
      message={opts.message}
      hint={opts.hint}
      thumbnailUrl={opts.thumbnailUrl}
      confirmText={opts.confirmText}
      cancelText={opts.cancelText}
      danger={opts.danger}
      onConfirm={() => confirmStore.close(true)}
      onCancel={() => confirmStore.close(false)}
    />
  );
}