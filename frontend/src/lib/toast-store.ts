/**
 * 全局 Toast 状态管理（单例）。
 * <p>
 * 用发布订阅模式，不依赖 React Context，
 * 好处：任意文件（组件、工具函数、API 拦截器）都能直接调 toast.xxx()
 */

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
let listeners: Listener[] = [];
let nextId = 1;

/** 默认显示时长（ms） */
const DEFAULT_DURATION: Record<ToastType, number> = {
  success: 2500,
  error: 3500,
  info: 2500,
};

function emit() {
  listeners.forEach((l) => l([...items]));
}

export const toastStore = {
  subscribe(listener: Listener): () => void {
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((l) => l !== listener);
    };
  },

  getSnapshot(): ToastItem[] {
    return items;
  },

  show(type: ToastType, message: string, duration?: number) {
    const id = nextId++;
    items = [...items, { id, type, message }];
    emit();
    const ms = duration ?? DEFAULT_DURATION[type];
    setTimeout(() => {
      items = items.filter((x) => x.id !== id);
      emit();
    }, ms);
  },
};

/** 快捷调用 */
export const toast = {
  success: (message: string, duration?: number) => toastStore.show('success', message, duration),
  error: (message: string, duration?: number) => toastStore.show('error', message, duration),
  info: (message: string, duration?: number) => toastStore.show('info', message, duration),
};