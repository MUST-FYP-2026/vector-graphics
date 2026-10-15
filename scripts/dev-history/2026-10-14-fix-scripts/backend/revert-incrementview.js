const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let t = fs.readFileSync(file, 'utf8');

// 情况 A：我加的 3 缓存版
const caseA = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void incrementView(Long postId) {`;
// 情况 B：我改成 1 缓存版
const caseB = `    @CacheEvict(value = CacheNames.POST_LIST, allEntries = true)
    public void incrementView(Long postId) {`;
// 情况 C：注释版
const caseC = `    // 2026-10-14 浏览量不清缓存（避免每次浏览都重建首页）
    public void incrementView(Long postId) {`;

const target = `    public void incrementView(Long postId) {`;

if (t.includes(caseA)) { t = t.replace(caseA, target); console.log('OK: removed @CacheEvict (case A)'); }
else if (t.includes(caseB)) { t = t.replace(caseB, target); console.log('OK: removed @CacheEvict (case B)'); }
else if (t.includes(caseC)) { t = t.replace(caseC, target); console.log('OK: removed comment (case C)'); }
else if (t.includes(target)) { console.log('SKIP: already clean'); }
else { console.log('FAIL: incrementView 结构不符'); }

fs.writeFileSync(file, t, 'utf8');
console.log('DONE');
