const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let t = fs.readFileSync(file, 'utf8');

// 恢复 bump（如果之前去掉）
if (t.includes('viewPost(postId).catch(() => {})')) {
  t = t.replace(
    'viewPost(postId).catch(() => {})',
    `// 2026-10-14 浏览后延时 500ms bump（debounce 避免快速进出多次触发）
    viewPost(postId).then(() => {
      if ((window as any).__bumpTimer) clearTimeout((window as any).__bumpTimer);
      (window as any).__bumpTimer = setTimeout(() => bumpCommunity(), 500);
    }).catch(() => {});`
  );
  console.log('OK: viewPost + debounced bump');
} else if (t.includes('viewPost(postId).then(() => bumpCommunity())')) {
  t = t.replace(
    'viewPost(postId).then(() => bumpCommunity()).catch(() => {});',
    `viewPost(postId).then(() => {
      if ((window as any).__bumpTimer) clearTimeout((window as any).__bumpTimer);
      (window as any).__bumpTimer = setTimeout(() => bumpCommunity(), 500);
    }).catch(() => {});`
  );
  console.log('OK: viewPost debounced');
} else {
  console.log('WARN: viewPost anchor not found, 贴出 viewPost 那 3 行');
}

fs.writeFileSync(file, t, 'utf8');
console.log('DONE frontend');
