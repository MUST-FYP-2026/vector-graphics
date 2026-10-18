const fs = require('fs');

// ========== 1. 后端：incrementView 只清 postList ==========
const f = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let t = fs.readFileSync(f, 'utf8');

// 情况 1：当前是 @CacheEvict 3 个
const case1 = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void incrementView(Long postId) {`;
const target = `    @CacheEvict(value = CacheNames.POST_LIST, allEntries = true)
    public void incrementView(Long postId) {`;

// 情况 2：当前完全没有 @CacheEvict（我上一次改动去掉了）
const case2 = `    // 2026-10-14 浏览量不清缓存（避免每次浏览都重建首页）
    public void incrementView(Long postId) {`;

if (t.includes(case1)) {
  t = t.replace(case1, target);
  console.log('OK 1: incrementView -> only postList');
} else if (t.includes(case2)) {
  t = t.replace(case2, target);
  console.log('OK 1: incrementView -> only postList (restored + trimmed)');
} else if (t.includes(target)) {
  console.log('SKIP 1: already only postList');
} else {
  console.log('FAIL 1: incrementView anchor not found. 贴出 incrementView 前后 5 行');
}

fs.writeFileSync(f, t, 'utf8');
console.log('DONE backend');
