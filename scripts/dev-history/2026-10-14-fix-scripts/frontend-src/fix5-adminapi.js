const fs = require('fs');
const file = 'lib/api/admin.ts';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('adminDeleteUser')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

const anchor = `export function adminUpdateUserStatus(userId: number, status: string) {`;
const insert = `export function adminDeleteUser(userId: number) {
  return request<null>(\`/api/admin/users/\${userId}\`, { method: 'DELETE' });
}

`;

if (!text.includes(anchor)) {
  console.log('FAIL: anchor not found');
  process.exit(1);
}

text = text.replace(anchor, insert + anchor);
fs.writeFileSync(file, text, 'utf8');
console.log('OK adminDeleteUser added');
