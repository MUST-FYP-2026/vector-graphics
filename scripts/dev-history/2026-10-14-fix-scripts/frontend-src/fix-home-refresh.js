const fs = require('fs');
const file = 'app/community/page.tsx';
let text = fs.readFileSync(file, 'utf8');

// 1. 加 import
if (!text.includes('useCommunityRefresh')) {
  text = text.replace(
    "import { useRouter } from 'next/navigation';",
    "import { useRouter } from 'next/navigation';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  console.log('OK 2a import');
}

// 2. 加 hook
if (!text.includes('const communityVersion')) {
  // 找 "const router = useRouter();" 后插入
  const anchor = 'const router = useRouter();';
  if (text.includes(anchor)) {
    text = text.replace(anchor, anchor + '\n  const communityVersion = useCommunityRefresh((s) => s.version);');
    console.log('OK 2b hook');
  } else {
    console.log('WARN 2b: router anchor not found');
  }
}

// 3. 首页 fetch 的 useEffect 依赖加 version
const oldEffect = `  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    listPosts({ sort: 'latest', page: 1, size: 8 })
      .then((res: PageResponse<PostItem>) => {
        if (!cancelled) setPosts(res.items);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);`;

const newEffect = `  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    listPosts({ sort: 'latest', page: 1, size: 8 })
      .then((res: PageResponse<PostItem>) => {
        if (!cancelled) setPosts(res.items);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [communityVersion]);`;

if (text.includes(oldEffect)) {
  text = text.replace(oldEffect, newEffect);
  console.log('OK 2c useEffect depends on version');
} else {
  console.log('WARN 2c: useEffect anchor not matched. Manual check needed');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 2');
