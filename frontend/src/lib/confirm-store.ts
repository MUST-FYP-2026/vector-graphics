/**
 * 全局 Confirm 状态管理（单例）。
 * <p>
 * 用法：
 *   const ok = await confirm({ title: '删除', message: '确认删除？', danger: true });
 *   if (!ok) return;
 */

export interface ConfirmOptions {
  title: string;
  message: string;
  hint?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  /** 缩略图 URL（可选，显示在对话框左侧） */
  thumbnailUrl?: string;
}

interface ConfirmState {
  open: boolean;
  opts: ConfirmOptions | null;
  resolve: ((v: boolean) => void) | null;
}

let state: ConfirmState = { open: false, opts: null, resolve: null };
let listener: ((s: ConfirmState) => void) | null = null;

function emit() {
  listener?.({ ...state });
}

export const confirmStore = {
  subscribe(l: (s: ConfirmState) => void): () => void {
    listener = l;
    return () => {
      if (listener === l) listener = null;
    };
  },

  getSnapshot(): ConfirmState {
    return state;
  },

  open(opts: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      // 如果已有未关闭的，先取消上一个
      if (state.open && state.resolve) {
        state.resolve(false);
      }
      state = { open: true, opts, resolve };
      emit();
    });
  },

  close(result: boolean) {
    const r = state.resolve;
    state = { open: false, opts: null, resolve: null };
    emit();
    r?.(result);
  },
};

/** 快捷调用（返回 Promise） */
export function confirm(opts: ConfirmOptions): Promise<boolean> {
  return confirmStore.open(opts);
}