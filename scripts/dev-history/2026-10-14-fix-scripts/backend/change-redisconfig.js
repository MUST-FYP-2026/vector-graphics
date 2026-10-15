const fs = require('fs');
const file = 'src/main/java/com/svgplatform/config/RedisConfig.java';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('CacheNames.POST_LIST')) {
  console.log('SKIP: already added');
  process.exit(0);
}

// 纯 ASCII 锚点
const anchor = 'perCache.put(CacheNames.USER_PROFILE, defaultConfig.entryTtl(Duration.ofMinutes(5)));';
if (!text.includes(anchor)) { console.log('FAIL: anchor not found'); process.exit(1); }

const insert = anchor + `
        perCache.put(CacheNames.POST_LIST, defaultConfig.entryTtl(Duration.ofMinutes(3)));
        perCache.put(CacheNames.POST_DETAIL, defaultConfig.entryTtl(Duration.ofMinutes(5)));
        perCache.put(CacheNames.SEARCH_RESULT, defaultConfig.entryTtl(Duration.ofMinutes(5)));
        perCache.put(CacheNames.FAVORITE_FOLDER, defaultConfig.entryTtl(Duration.ofMinutes(10)));
        perCache.put(CacheNames.STATS_OVERVIEW, defaultConfig.entryTtl(Duration.ofMinutes(5)));`;

text = text.replace(anchor, insert);
fs.writeFileSync(file, text, 'utf8');
console.log('OK 2/5 RedisConfig + 5 TTLs');
