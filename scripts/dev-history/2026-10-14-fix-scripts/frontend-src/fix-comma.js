const fs = require('fs');
const file = 'app/community/page.tsx';
let text = fs.readFileSync(file, 'utf8');

// 把 ,, 替换成 ,
const before = (text.match(/,,/g) || []).length;
text = text.replace(/,\s*,/g, ',');
const after = (text.match(/,,/g) || []).length;
fs.writeFileSync(file, text, 'utf8');
console.log('OK fixed ' + before + ' duplicate commas, remaining: ' + after);
