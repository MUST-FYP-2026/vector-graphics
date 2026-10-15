const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/admin/service/AdminUserService.java';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('ne(User::getStatus, "deleted")')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

const anchor = 'qw.orderByDesc(User::getCreatedAt);';
const insert = 'qw.ne(User::getStatus, "deleted");\n        ' + anchor;

if (!text.includes(anchor)) {
  console.log('FAIL: anchor not found');
  process.exit(1);
}
text = text.replace(anchor, insert);
fs.writeFileSync(file, text, 'utf8');
console.log('OK backend: filter out deleted users');
