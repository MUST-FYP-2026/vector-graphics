const fs = require('fs');
const content = `import { create } from 'zustand';

/**
 * 2026-10-14 \u793e\u533a\u5237\u65b0\u89e6\u53d1\u5668\u3002
 *
 * \u8be6\u60c5\u9875\u70b9\u8d5e/\u6536\u85cf/\u8bc4\u8bba\u540e\u8c03 bump()\uff0c
 * \u9996\u9875/\u70ed\u5ea6\u699c\u76d1\u542c version \u53d8\u5316\u91cd\u65b0 fetch\u3002
 */
export const useCommunityRefresh = create<{
  version: number;
  bump: () => void;
}>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));
`;

fs.writeFileSync('stores/community-refresh-store.ts', content, 'utf8');
console.log('OK 1 store created');
