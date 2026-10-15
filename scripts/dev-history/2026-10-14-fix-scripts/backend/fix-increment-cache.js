const fs = require('fs');

// ========== 后端 1：incrementView/incrementDownload 加 @CacheEvict ==========
const f = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let t = fs.readFileSync(f, 'utf8');

// 1a. 加 import CacheEvict（如果没有）
if (!t.includes('import org.springframework.cache.annotation.CacheEvict;')) {
  t = t.replace(
    /^import org\.springframework\.cache\.annotation\.Cacheable;$/m,
    'import org.springframework.cache.annotation.Cacheable;\nimport org.springframework.cache.annotation.CacheEvict;'
  );
  console.log('OK 1a import CacheEvict');
}

// 1b. incrementView 加 @CacheEvict
if (t.includes('@CacheEvict(value = CacheNames.POST_LIST, allEntries = true)\n    public void incrementView')) {
  console.log('SKIP 1b incrementView already has evict');
} else {
  const old = `    public void incrementView(Long postId) {`;
  const neu = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void incrementView(Long postId) {`;
  if (t.includes(old)) {
    t = t.replace(old, neu);
    console.log('OK 1b incrementView @CacheEvict');
  } else {
    console.log('FAIL 1b: incrementView not found');
  }
}

// 1c. incrementDownload 加 @CacheEvict
if (t.includes('@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    public void incrementDownload')) {
  console.log('SKIP 1c incrementDownload already has evict');
} else {
  const old = `    public void incrementDownload(Long postId) {`;
  const neu = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void incrementDownload(Long postId) {`;
  if (t.includes(old)) {
    t = t.replace(old, neu);
    console.log('OK 1c incrementDownload @CacheEvict');
  } else {
    console.log('FAIL 1c: incrementDownload not found');
  }
}

fs.writeFileSync(f, t, 'utf8');
console.log('DONE backend');
