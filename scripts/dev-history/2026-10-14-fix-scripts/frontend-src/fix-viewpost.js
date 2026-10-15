const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let t = fs.readFileSync(file, 'utf8');

const old = `    if (viewReportedRef.current) return;
    viewReportedRef.current = true;
    viewPost(postId).then(() => bumpCommunity()).catch(() => {});`;

const neu = `    // 2026-10-14 sessionStorage 防重复计数（页面刷新算同一会话）
    const key = 'viewed_post_' + postId;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    viewPost(postId).then(() => bumpCommunity()).catch(() => {});`;

if (t.includes(neu)) {
  console.log('SKIP: already patched');
} else if (t.includes(old)) {
  t = t.replace(old, neu);
  fs.writeFileSync(file, t, 'utf8');
  console.log('OK 1: viewPost uses sessionStorage');
} else {
  console.log('FAIL 1: anchor not found');
  // 找 viewPost 附近看实际代码
  const idx = t.indexOf('viewPost(postId)');
  if (idx >= 0) console.log('DEBUG:', JSON.stringify(t.substring(idx - 200, idx + 100)));
}
