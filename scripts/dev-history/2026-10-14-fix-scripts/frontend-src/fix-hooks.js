const fs = require('fs');

// ========== 1. tags/page.tsx ==========
const f1 = 'app/community/tags/page.tsx';
let t1 = fs.readFileSync(f1, 'utf8');
if (!t1.includes('useCommunityRefresh')) {
  t1 = t1.replace(
    "import { useEffect, useState, useMemo } from 'react';",
    "import { useEffect, useState, useMemo } from 'react';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  // 在组件函数开头加 hook 调用
  const m = t1.match(/export default function \w+\(\) \{/);
  if (m) {
    t1 = t1.replace(m[0], m[0] + '\n  const communityVersion = useCommunityRefresh((s) => s.version);');
  }
  // useEffect 依赖加 version
  t1 = t1.replace(/(\n\s+listAllTags\(\)[\s\S]*?\}, \[\]\);)/, (match) => match.replace('}, []);', '}, [communityVersion]);'));
  fs.writeFileSync(f1, t1, 'utf8');
  console.log('OK 1: tags/page.tsx');
}

// ========== 2. search/page.tsx ==========
const f2 = 'app/community/search/page.tsx';
let t2 = fs.readFileSync(f2, 'utf8');
if (!t2.includes('useCommunityRefresh')) {
  t2 = t2.replace(
    "import { useEffect, useState, Suspense } from 'react';",
    "import { useEffect, useState, Suspense } from 'react';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  // 在内部组件里加 hook
  const m = t2.match(/function \w+\(\) \{/);
  if (m) {
    t2 = t2.replace(m[0], m[0] + '\n  const communityVersion = useCommunityRefresh((s) => s.version);');
  }
  // 搜索 useEffect 依赖加 version（在 141 行附近那个）
  const idx = t2.indexOf('if (!hasAnyFilter) {');
  if (idx > 0) {
    // 找该 useEffect 的结尾
    const after = t2.substring(idx);
    const endMatch = after.match(/\}, \[([^\]]+)\]\);/);
    if (endMatch) {
      const oldDeps = '}, [' + endMatch[1] + ']);';
      const newDeps = '}, [' + endMatch[1] + ', communityVersion]);';
      t2 = t2.replace(oldDeps, newDeps);
    }
  }
  fs.writeFileSync(f2, t2, 'utf8');
  console.log('OK 2: search/page.tsx');
}

// ========== 3. profile/page.tsx ==========
const f3 = 'app/(main)/profile/[username]/page.tsx';
let t3 = fs.readFileSync(f3, 'utf8');
if (!t3.includes('useCommunityRefresh')) {
  t3 = t3.replace(
    "import { useEffect, useState } from 'react';",
    "import { useEffect, useState } from 'react';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  const m = t3.match(/export default function \w+\(\) \{/);
  if (m) {
    t3 = t3.replace(m[0], m[0] + '\n  const communityVersion = useCommunityRefresh((s) => s.version);');
  }
  // 3 个 useEffect 的依赖都加 version
  // 1) getUserByUsername
  t3 = t3.replace('}, [username]);', '}, [username, communityVersion]);');
  // 2) getUserStats
  t3 = t3.replace('}, [user]);', '}, [user, communityVersion]);');
  // 3) Tab 内容（找它依赖的数组）
  // 简单处理：找第二个 "}, [user])" 也加
  // 上面 2 已经全部替换
  fs.writeFileSync(f3, t3, 'utf8');
  console.log('OK 3: profile/page.tsx');
}

console.log('DONE');
