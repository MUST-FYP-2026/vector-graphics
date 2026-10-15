const fs = require('fs');
const out = [];

// [1] StrictMode 确认
out.push('===== [1] next.config.ts =====');
out.push(fs.readFileSync('frontend/next.config.ts', 'utf8'));

// [2] 详情页 viewPost useEffect 当前代码
out.push('\n===== [2] 详情页 viewPost 段 =====');
const detail = fs.readFileSync('frontend/src/app/community/post/[id]/page.tsx', 'utf8').split('\n');
let i = detail.findIndex(l => l.includes('viewPost(postId)'));
if (i >= 0) {
  for (let j = Math.max(0, i - 8); j < Math.min(detail.length, i + 5); j++) {
    out.push((j+1) + ': ' + detail[j]);
  }
}

// [3] 各列表页 useEffect 依赖
out.push('\n===== [3] 各列表页 useEffect =====');
const pages = [
  'frontend/src/app/community/page.tsx',
  'frontend/src/app/community/posts/page.tsx',
  'frontend/src/app/community/tags/page.tsx',
  'frontend/src/app/community/search/page.tsx',
  'frontend/src/app/(main)/profile/[username]/page.tsx',
];
for (const p of pages) {
  out.push('\n--- ' + p + ' ---');
  if (!fs.existsSync(p)) { out.push('  [不存在]'); continue; }
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  lines.forEach((l, idx) => {
    if (/useCommunityRefresh|communityVersion/.test(l)) {
      out.push((idx+1) + ': ' + l.trim());
    }
  });
}

// [4] backend: viewPost 是否被 2 次调用无法从代码确定，但可以看 incrementView 当前注解
out.push('\n===== [4] 后端 incrementView 段 =====');
const svc = fs.readFileSync('backend/src/main/java/com/svgplatform/modules/community/service/PostService.java', 'utf8').split('\n');
i = svc.findIndex(l => l.includes('public void incrementView'));
if (i >= 0) {
  for (let j = Math.max(0, i - 3); j < Math.min(svc.length, i + 12); j++) {
    out.push((j+1) + ': ' + svc[j]);
  }
}

fs.writeFileSync('C:/Users/z1804/Desktop/full-debug.txt', out.join('\n'), 'utf8');
console.log('输出: C:/Users/z1804/Desktop/full-debug.txt');
