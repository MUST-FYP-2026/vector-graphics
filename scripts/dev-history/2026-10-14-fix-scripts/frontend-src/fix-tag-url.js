const fs = require('fs');
const file = 'app/community/posts/page.tsx';
let t = fs.readFileSync(file, 'utf8');

// 1. chip 点击：加 router.replace 同步 URL
const oldChip = `onClick={() => { setTagId(t.id); setPage(1); }}`;
const newChip = `onClick={() => {
                      setTagId(t.id);
                      setPage(1);
                      router.replace(\`/community/posts?tagId=\${t.id}\`, { scroll: false });
                    }}`;

if (t.includes(newChip)) {
  console.log('SKIP 1a: chip already syncs URL');
} else if (t.includes(oldChip)) {
  t = t.replace(oldChip, newChip);
  console.log('OK 1a: chip -> sync URL');
} else {
  console.log('FAIL 1a: chip anchor not found');
}

// 2. "全部" 按钮：清除 tagId + URL
// 先找 clearTag 函数
const clearTagOld = `const clearTag = () => { setTagId(null); setPage(1); };`;
const clearTagNew = `const clearTag = () => {
    setTagId(null);
    setPage(1);
    router.replace('/community/posts', { scroll: false });
  };`;

if (t.includes(clearTagNew)) {
  console.log('SKIP 1b: clearTag already syncs URL');
} else if (t.includes(clearTagOld)) {
  t = t.replace(clearTagOld, clearTagNew);
  console.log('OK 1b: clearTag -> sync URL');
} else {
  // 试试别的写法
  const alt = `const clearTag = () => {`;
  if (t.includes(alt)) {
    // 手动找函数体
    const idx = t.indexOf(alt);
    const end = t.indexOf('};', idx);
    const body = t.substring(idx, end);
    console.log('WARN 1b: clearTag 结构不符，实际为：');
    console.log(body);
  } else {
    console.log('FAIL 1b: clearTag 未找到');
  }
}

fs.writeFileSync(file, t, 'utf8');
console.log('DONE 1');
