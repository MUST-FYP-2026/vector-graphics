const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let text = fs.readFileSync(file, 'utf8');

// 1. import CacheNames + Cacheable（如没有）
if (!text.includes('import com.svgplatform.common.constant.CacheNames;')) {
  text = text.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.common.constant.CacheNames;');
  console.log('OK 3a import CacheNames');
}
if (!text.includes('import org.springframework.cache.annotation.Cacheable;')) {
  text = text.replace(
    /^(import org\.springframework\.cache\.annotation\.CacheEvict;)$/m,
    '$1\nimport org.springframework.cache.annotation.Cacheable;'
  );
  console.log('OK 3a2 import Cacheable');
}

// 2. list 加 @Cacheable
const anchor1 = 'public PageResponse<PostResponse> list(String sort, int page, int size, Long tagId) {';
if (text.includes(anchor1) && !text.includes('CacheNames.POST_LIST,\n               key')) {
  text = text.replace(anchor1,
    '@Cacheable(value = CacheNames.POST_LIST, key = "(#sort ?: \'new\') + \':\' + #page + \':\' + #size + \':\' + (#tagId ?: 0)")\n    ' + anchor1);
  console.log('OK 3b list @Cacheable');
} else {
  console.log('SKIP 3b list');
}

// 3. searchPaged 加 @Cacheable
const anchor2 = 'public PageResponse<PostResponse> searchPaged(String sort, String order, String range,';
if (text.includes(anchor2) && !text.includes('CacheNames.SEARCH_RESULT,')) {
  text = text.replace(anchor2,
    '@Cacheable(value = CacheNames.SEARCH_RESULT, key = "(#sort ?: \'\') + \':\' + (#order ?: \'\') + \':\' + (#range ?: \'\') + \':\' + (#page ?: 0) + \':\' + (#size ?: 0)")\n    ' + anchor2);
  console.log('OK 3c searchPaged @Cacheable');
} else {
  console.log('SKIP 3c searchPaged');
}

// 4. create 加 POST_LIST 清除
const anchor3 = '@CacheEvict(value = "tags", allEntries = true)\n    public PostDetailResponse create(';
if (text.includes(anchor3)) {
  text = text.replace(anchor3, '@CacheEvict(value = { "tags", CacheNames.POST_LIST }, allEntries = true)\n    public PostDetailResponse create(');
  console.log('OK 3d create evict postList');
}

// 5. update 加 POST_LIST + POST_DETAIL 清除
const anchor4 = '@CacheEvict(value = "tags", allEntries = true)\n    public PostDetailResponse update(';
if (text.includes(anchor4)) {
  text = text.replace(anchor4, '@CacheEvict(value = { "tags", CacheNames.POST_LIST, CacheNames.POST_DETAIL }, allEntries = true)\n    public PostDetailResponse update(');
  console.log('OK 3e update evict postList+detail');
}

// 6. delete 加 @CacheEvict
const anchor5 = '    public void delete(Long userId, Long postId) {';
if (text.includes(anchor5) && !text.includes('@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL }')) {
  text = text.replace(anchor5,
    '    @CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL }, allEntries = true)\n' + anchor5);
  console.log('OK 3f delete evict');
} else {
  console.log('SKIP 3f delete');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 3/5 PostService');
