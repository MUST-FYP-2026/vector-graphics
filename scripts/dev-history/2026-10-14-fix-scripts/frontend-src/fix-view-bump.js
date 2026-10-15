const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let text = fs.readFileSync(file, 'utf8');

const old = `      viewPost(postId).catch(() => {});`;
const neu = `      viewPost(postId).then(() => bumpCommunity()).catch(() => {});`;

if (text.includes(neu)) {
  console.log('SKIP 2: already patched');
  process.exit(0);
}

if (text.includes(old)) {
  text = text.replace(old, neu);
  fs.writeFileSync(file, text, 'utf8');
  console.log('OK 2 viewPost + bump');
} else {
  console.log('WARN 2: anchor not found, manual check');
}
