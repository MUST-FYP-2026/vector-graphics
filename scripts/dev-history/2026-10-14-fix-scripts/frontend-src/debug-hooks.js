const fs = require('fs');
const out = [];
['app/community/tags/page.tsx', 'app/community/search/page.tsx', 'app/(main)/profile/[username]/page.tsx'].forEach(f => {
  if (!fs.existsSync(f)) { out.push(f + ' 不存在'); return; }
  out.push('===== ' + f + ' =====');
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.slice(0, 60).forEach((l, i) => {
    if (/useEffect|useState|listPosts|searchPaged|listPostsByUser|const \[/.test(l)) {
      out.push((i+1) + ': ' + l.trim());
    }
  });
});
fs.writeFileSync('C:/Users/z1804/Desktop/hook-info.txt', out.join('\n'), 'utf8');
console.log('输出: C:/Users/z1804/Desktop/hook-info.txt');
