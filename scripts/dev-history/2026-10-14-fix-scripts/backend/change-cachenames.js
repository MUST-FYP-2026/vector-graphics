const fs = require('fs');
const file = 'src/main/java/com/svgplatform/common/constant/CacheNames.java';
let text = fs.readFileSync(file, 'utf8');

// 纯 ASCII 锚点：private CacheNames 前面插入 5 个常量
const anchor = 'private CacheNames() {';
if (!text.includes(anchor)) { console.log('FAIL: anchor not found'); process.exit(1); }
if (text.includes('public static final String POST_LIST')) {
  console.log('SKIP: already added');
  process.exit(0);
}

const insert = `public static final String POST_LIST = "postList";
    public static final String POST_DETAIL = "postDetail";
    public static final String SEARCH_RESULT = "searchResult";
    public static final String FAVORITE_FOLDER = "favoriteFolder";
    public static final String STATS_OVERVIEW = "statsOverview";

    `;

text = text.replace(anchor, insert + anchor);
fs.writeFileSync(file, text, 'utf8');
console.log('OK 1/5 CacheNames + 5 constants');
