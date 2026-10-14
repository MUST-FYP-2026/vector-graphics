const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let text = fs.readFileSync(file, 'utf8');

if (text.includes("from '@/stores/community-refresh-store'")) {
  console.log('SKIP: import already exists');
  process.exit(0);
}

// 在第一个 import 后插入
const firstImportIdx = text.indexOf("import ");
if (firstImportIdx < 0) {
  console.log('FAIL: no import found');
  process.exit(1);
}
const insertAfter = text.indexOf('\n', firstImportIdx);
text = text.slice(0, insertAfter + 1) + "import { useCommunityRefresh } from '@/stores/community-refresh-store';\n" + text.slice(insertAfter + 1);

fs.writeFileSync(file, text, 'utf8');
console.log('OK added import');
