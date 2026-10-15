const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let t = fs.readFileSync(file, 'utf8');

// 1. incrementView 去掉 @CacheEvict（浏览量不值得清缓存）
const viewOld = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void incrementView(Long postId) {`;
const viewNew = `    // 2026-10-14 浏览量不清缓存（避免每次浏览都重建首页）
    public void incrementView(Long postId) {`;

if (t.includes(viewOld)) {
  t = t.replace(viewOld, viewNew);
  console.log('OK 1: incrementView no longer evicts cache');
} else if (!t.includes('@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    public void incrementView')) {
  console.log('SKIP 1: already removed');
}

// 2. incrementDownload 只清 postDetail（其他保持）
const dlOld = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void incrementDownload(Long postId) {`;
const dlNew = `    @CacheEvict(value = CacheNames.POST_DETAIL, allEntries = true)
    public void incrementDownload(Long postId) {`;

if (t.includes(dlOld)) {
  t = t.replace(dlOld, dlNew);
  console.log('OK 2: incrementDownload only evicts postDetail');
}

fs.writeFileSync(file, t, 'utf8');
console.log('DONE');
