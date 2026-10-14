const fs = require('fs');

// ================== 1. posts/page.tsx: tagId 从 URL 直接读 ==================
const postsFile = 'app/community/posts/page.tsx';
let posts = fs.readFileSync(postsFile, 'utf8');

// 1a. 加 useCommunityRefresh import
if (!posts.includes('useCommunityRefresh')) {
  posts = posts.replace(
    "import { useSearchParams, useRouter } from 'next/navigation';",
    "import { useSearchParams, useRouter } from 'next/navigation';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  console.log('OK 1a import useCommunityRefresh');
}

// 1b. 删掉 tagId 的 state + effect，改为从 URL 直接读
const oldTagState = `  const [tagId, setTagId] = useState<number | null>(null);`;
const newTagState = `  const communityVersion = useCommunityRefresh((s) => s.version);
  const urlTagId = searchParams.get('tagId');
  const tagId = urlTagId ? Number(urlTagId) : null;`;

if (posts.includes(oldTagState)) {
  posts = posts.replace(oldTagState, newTagState);
  console.log('OK 1b tagId from URL');
}

// 1c. 删掉监听 searchParams 的 useEffect（不再需要）
const oldEffect = `  // URL 参数：tagId
  useEffect(() => {
    const tid = searchParams.get('tagId');
    if (tid) setTagId(Number(tid));
  }, [searchParams]);

`;
if (posts.includes(oldEffect)) {
  posts = posts.replace(oldEffect, '');
  console.log('OK 1c remove searchParams effect');
}

// 1d. fetch useEffect 依赖加 communityVersion
const oldDeps = `  }, [sort, order, tagId, page, size]);`;
const newDeps = `  }, [sort, order, tagId, page, size, communityVersion]);`;
if (posts.includes(oldDeps)) {
  posts = posts.replace(oldDeps, newDeps);
  console.log('OK 1d fetch deps + communityVersion');
}

// 1e. chip 点击改用 router.push
const oldChip = `onClick={() => {
                      setTagId(t.id);
                      setPage(1);
                      router.replace(\`/community/posts?tagId=\${t.id}\`, { scroll: false });
                    }}`;
const newChip = `onClick={() => {
                      setPage(1);
                      router.replace(\`/community/posts?tagId=\${t.id}\`, { scroll: false });
                    }}`;
if (posts.includes(oldChip)) {
  posts = posts.replace(oldChip, newChip);
  console.log('OK 1e chip no setTagId');
}

// 1f. clearTag 改 router.push
const oldClear = `  const clearTag = () => {
    setTagId(null);
    setPage(1);
    router.replace('/community/posts', { scroll: false });
  };`;
const newClear = `  const clearTag = () => {
    setPage(1);
    router.replace('/community/posts', { scroll: false });
  };`;
if (posts.includes(oldClear)) {
  posts = posts.replace(oldClear, newClear);
  console.log('OK 1f clearTag no setTagId');
}

fs.writeFileSync(postsFile, posts, 'utf8');
console.log('DONE posts/page.tsx');

// ================== 2. 其他页面加 useCommunityRefresh（浏览量刷新） ==================
const pages = [
  { file: 'app/community/tags/page.tsx', anchor: null },
  { file: 'app/community/search/page.tsx', anchor: null },
];
for (const p of pages) {
  if (!fs.existsSync(p.file)) { console.log('SKIP ' + p.file + ' not exists'); continue; }
  let t = fs.readFileSync(p.file, 'utf8');
  if (t.includes('useCommunityRefresh')) { console.log('SKIP ' + p.file + ' already has hook'); continue; }
  // 只在文件顶部加 import；实际 hook 调用需要按各页结构改，先跳过
  console.log('WARN ' + p.file + ' 需要手动加 useCommunityRefresh（见下方说明）');
}
