const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let t = fs.readFileSync(file, 'utf8');

const old = `viewPost(postId).then(() => bumpCommunity()).catch(() => {});`;
const neu = `// 2026-10-14 浏览不刷新首页（避免每次访问都重建缓存）
    viewPost(postId).catch(() => {});`;

if (t.includes(old)) {
  t = t.replace(old, neu);
  fs.writeFileSync(file, t, 'utf8');
  console.log('OK: viewPost no longer bumps');
} else if (t.includes('// 2026-10-14 浏览不刷新')) {
  console.log('SKIP: already removed');
} else {
  console.log('WARN: viewPost bump anchor not found');
}
