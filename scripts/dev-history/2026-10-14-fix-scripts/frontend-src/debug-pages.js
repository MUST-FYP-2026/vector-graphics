const fs = require('fs');
const out = [];
const files = [
  'app/community/tags/page.tsx',
  'app/community/search/page.tsx',
  'app/(main)/profile/[username]/page.tsx',
];
for (const f of files) {
  out.push('\n===== ' + f + ' =====');
  if (!fs.existsSync(f)) { out.push('  [不存在]'); continue; }
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((l, i) => {
    if (/useEffect|listPosts|searchPaged|listPostsByUser|getPostDetail/.test(l)) {
      // 输出 context 5 行
      const from = Math.max(0, i - 1);
      const to = Math.min(lines.length - 1, i + 8);
      out.push('--- ' + (i+1) + ' ---');
      for (let j = from; j <= to; j++) out.push((j+1) + ': ' + lines[j]);
      out.push('');
    }
  });
}
fs.writeFileSync('C:/Users/z1804/Desktop/pages-info.txt', out.join('\n'), 'utf8');
console.log('输出: C:/Users/z1804/Desktop/pages-info.txt');
