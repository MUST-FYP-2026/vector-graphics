const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let t = fs.readFileSync(file, 'utf8');

const target = `    @CacheEvict(value = CacheNames.POST_LIST, allEntries = true)
    public void incrementView(Long postId) {`;

if (t.includes(target)) {
  console.log('SKIP: already patched');
  process.exit(0);
}

// 处理 3 种当前状态
const cases = [
  `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    public void incrementView(Long postId) {`,
  `    // 2026-10-14 浏览量不清缓存（避免每次浏览都重建首页）\n    public void incrementView(Long postId) {`,
  `    public void incrementView(Long postId) {`,
];

let done = false;
for (const c of cases) {
  if (t.includes(c)) {
    t = t.replace(c, target);
    fs.writeFileSync(file, t, 'utf8');
    console.log('OK: incrementView -> @CacheEvict postList only');
    done = true;
    break;
  }
}
if (!done) {
  console.log('FAIL: incrementView 结构不符，贴出前后 5 行');
}
