import { create } from 'zustand';

/**
 * 2026-10-14 社区刷新触发器。
 *
 * 详情页点赞/收藏/评论后调 bump()，
 * 首页/热度榜监听 version 变化重新 fetch。
 */
export const useCommunityRefresh = create<{
  version: number;
  bump: () => void;
}>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));
