const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/admin/service/AdminPostService.java';
let text = fs.readFileSync(file, 'utf8');

// 1. 加 import CacheEvict + CacheNames
if (!text.includes('import org.springframework.cache.annotation.CacheEvict;')) {
  text = text.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.common.constant.CacheNames;\nimport org.springframework.cache.annotation.CacheEvict;');
  console.log('OK 1a import');
}

// 2. updateStatus 加 @CacheEvict
const oldUS = `    public void updateStatus(Long postId, String newStatus) {`;
const newUS = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void updateStatus(Long postId, String newStatus) {`;
if (text.includes(oldUS) && !text.includes('@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    public void updateStatus')) {
  text = text.replace(oldUS, newUS);
  console.log('OK 1b updateStatus @CacheEvict');
}

// 3. delete 加 @CacheEvict
const oldDel = `    public void delete(Long postId) {`;
const newDel = `    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)
    public void delete(Long postId) {`;
if (text.includes(oldDel) && !text.includes('@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)\n    public void delete')) {
  text = text.replace(oldDel, newDel);
  console.log('OK 1c delete @CacheEvict');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE AdminPostService');
