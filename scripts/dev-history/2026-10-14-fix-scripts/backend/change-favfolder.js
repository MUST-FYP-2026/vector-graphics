const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/community/service/FavoriteFolderService.java';
let text = fs.readFileSync(file, 'utf8');

if (!text.includes('import com.svgplatform.common.constant.CacheNames;')) {
  text = text.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.common.constant.CacheNames;\nimport org.springframework.cache.annotation.Cacheable;\nimport org.springframework.cache.annotation.CacheEvict;');
  console.log('OK 4a imports');
}

const anchor1 = '    public List<FavoriteFolderResponse> listByUser(Long userId) {';
if (text.includes(anchor1) && !text.includes('CacheNames.FAVORITE_FOLDER, key = "#userId")\n    ' + anchor1)) {
  text = text.replace(anchor1, '    @Cacheable(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n' + anchor1);
  console.log('OK 4b listByUser @Cacheable');
}

const anchor2 = '    public FavoriteFolderResponse create(';
if (text.includes(anchor2) && !text.includes('@CacheEvict(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n    ' + anchor2)) {
  text = text.replace(anchor2, '    @CacheEvict(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n' + anchor2);
  console.log('OK 4c create evict');
}

const anchor3 = '    public FavoriteFolderResponse update(';
if (text.includes(anchor3) && !text.includes('@CacheEvict(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n    ' + anchor3)) {
  text = text.replace(anchor3, '    @CacheEvict(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n' + anchor3);
  console.log('OK 4d update evict');
}

const anchor4 = '    public void delete(Long userId, Long folderId) {';
if (text.includes(anchor4) && !text.includes('@CacheEvict(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n    ' + anchor4)) {
  text = text.replace(anchor4, '    @CacheEvict(value = CacheNames.FAVORITE_FOLDER, key = "#userId")\n' + anchor4);
  console.log('OK 4e delete evict');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 4/5 FavoriteFolderService');
