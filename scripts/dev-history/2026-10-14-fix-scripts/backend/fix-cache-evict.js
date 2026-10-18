const fs = require('fs');

// ===== 1. InteractionService 加 @CacheEvict =====
const f1 = 'src/main/java/com/svgplatform/modules/community/service/InteractionService.java';
let t1 = fs.readFileSync(f1, 'utf8');

// 加 import（没有才加）
if (!t1.includes('import org.springframework.cache.annotation.CacheEvict;')) {
  t1 = t1.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.common.constant.CacheNames;\nimport org.springframework.cache.annotation.CacheEvict;');
  console.log('OK 1a InteractionService import');
}

// 给 like/unlike/favorite/unfavorite 加 @CacheEvict
const methods1 = [
  'public void like(',
  'public void unlike(',
  'public void favorite(',
  'public void unfavorite(',
];
const evict = `@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    `;
let count1 = 0;
for (const m of methods1) {
  const re = new RegExp('(\\n\\s{4})(' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'g');
  const before = t1;
  t1 = t1.replace(re, (match, indent, sig) => {
    // 如果已经有 @CacheEvict 就不加
    if (before.lastIndexOf('@CacheEvict', match.index) > match.index - 300) return match;
    count1++;
    return '\n    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    ' + sig;
  });
}
console.log('OK 1b InteractionService + ' + count1 + ' @CacheEvict');
fs.writeFileSync(f1, t1, 'utf8');

// ===== 2. CommentService 加 @CacheEvict =====
const f2 = 'src/main/java/com/svgplatform/modules/community/service/CommentService.java';
let t2 = fs.readFileSync(f2, 'utf8');

if (!t2.includes('import org.springframework.cache.annotation.CacheEvict;')) {
  t2 = t2.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.common.constant.CacheNames;\nimport org.springframework.cache.annotation.CacheEvict;');
  console.log('OK 2a CommentService import');
}

const methods2 = ['public CommentResponse create(', 'public void delete('];
let count2 = 0;
for (const m of methods2) {
  const re = new RegExp('(\\n\\s{4})(' + m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'g');
  const before = t2;
  t2 = t2.replace(re, (match, indent, sig) => {
    if (before.lastIndexOf('@CacheEvict', match.index) > match.index - 300) return match;
    count2++;
    return '\n    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    ' + sig;
  });
}
console.log('OK 2b CommentService + ' + count2 + ' @CacheEvict');
fs.writeFileSync(f2, t2, 'utf8');

console.log('DONE backend');
