const fs = require('fs');
const file = 'app/community/posts/page.tsx';
let t = fs.readFileSync(file, 'utf8');

// 删掉 clearTag 里的 setTagId(null);
const old1 = `  const clearTag = () => {
    setTagId(null);
    setPage(1);
    router.replace('/community/posts');
  };`;
const new1 = `  const clearTag = () => {
    setPage(1);
    router.replace('/community/posts');
  };`;

if (t.includes(old1)) {
  t = t.replace(old1, new1);
  console.log('OK clearTag 修复');
} else if (t.includes('setTagId(null);')) {
  // 兜底：任何地方出现 setTagId(null) 都删
  t = t.replace(/\s*setTagId\(null\);/g, '');
  console.log('OK 兜底清理 setTagId');
} else {
  console.log('SKIP: 没有 setTagId(null)');
}

// 顺便检查有没有其他 setTagId 残留
const remaining = (t.match(/setTagId/g) || []).length;
console.log('剩余 setTagId 引用: ' + remaining);

fs.writeFileSync(file, t, 'utf8');
console.log('DONE');
