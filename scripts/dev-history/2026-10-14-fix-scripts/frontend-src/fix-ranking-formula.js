const fs = require('fs');
const file = 'app/community/ranking/page.tsx';
let text = fs.readFileSync(file, 'utf8');

// 删除包含"热度 = 点赞 × 3 + 收藏 × 5 + 评论 × 4"的整个 <p> 标签
const oldP = `            <p className="text-sm text-[#f2f2f2]/50">
              \u70ed\u5ea6 = \u70b9\u8d5e \u00d7 3 + \u6536\u85cf \u00d7 5 + \u8bc4\u8bba \u00d7 4
            </p>`;

if (text.includes(oldP)) {
  text = text.replace(oldP, '');
  fs.writeFileSync(file, text, 'utf8');
  console.log('OK 2 remove heat formula text');
} else if (!text.includes('\u70ed\u5ea6 = ')) {
  console.log('SKIP 2: already removed');
} else {
  console.log('WARN 2: text pattern not exactly matched');
  // 尝试宽松匹配：找 <p ... > 热度 = ... 的块
  const re = /<p[^>]*>\s*热度\s*=[^<]*<\/p>/;
  if (re.test(text)) {
    text = text.replace(re, '');
    fs.writeFileSync(file, text, 'utf8');
    console.log('OK 2 (fallback regex) remove heat formula');
  } else {
    console.log('FAIL 2: please manually delete the <p> with heat formula');
  }
}
