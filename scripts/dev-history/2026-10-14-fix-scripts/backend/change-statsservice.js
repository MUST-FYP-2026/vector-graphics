const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/stats/service/StatsService.java';
let text = fs.readFileSync(file, 'utf8');

if (!text.includes('import com.svgplatform.common.constant.CacheNames;')) {
  text = text.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.common.constant.CacheNames;\nimport org.springframework.cache.annotation.Cacheable;');
  console.log('OK 5a imports');
}

const anchor = '    public StatsOverview overview() {';
if (text.includes(anchor) && !text.includes('CacheNames.STATS_OVERVIEW')) {
  text = text.replace(anchor, '    @Cacheable(value = CacheNames.STATS_OVERVIEW, key = "\'all\'")\n' + anchor);
  console.log('OK 5b overview @Cacheable');
} else {
  console.log('SKIP 5b already cached');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 5/5 StatsService');
