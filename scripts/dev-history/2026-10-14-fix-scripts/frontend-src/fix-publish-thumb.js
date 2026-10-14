const fs = require('fs');
const file = 'app/community/publish/page.tsx';
let text = fs.readFileSync(file, 'utf8');

const old = 'const thumb = f.svgUrl ? assetUrl(f.svgUrl) : assetUrl(f.originalUrl);';
const neu = 'const thumb = f.thumbnailUrl ? assetUrl(f.thumbnailUrl) : (f.svgUrl ? assetUrl(f.svgUrl) : assetUrl(f.originalUrl));';

if (!text.includes(old)) {
  console.log('WARN: anchor not found (maybe already patched)');
  process.exit(0);
}
text = text.replace(old, neu);
fs.writeFileSync(file, text, 'utf8');
console.log('OK publish thumb uses thumbnailUrl first');
