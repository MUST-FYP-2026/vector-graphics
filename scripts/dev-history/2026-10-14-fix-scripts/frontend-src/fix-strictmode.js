const fs = require('fs');
const file = 'next.config.ts';
let t = fs.readFileSync(file, 'utf8');

if (t.includes('reactStrictMode')) {
  console.log('SKIP: already set');
  process.exit(0);
}

// 在 const nextConfig 里插入 reactStrictMode: false
const old = `const nextConfig: NextConfig = {
  /* config options here */
};`;

const neu = `const nextConfig: NextConfig = {
  // 2026-10-14 关闭 StrictMode 双调用（dev 环境每次 effect 会跑 2 次，导致请求翻倍）
  reactStrictMode: false,
};`;

if (t.includes(old)) {
  t = t.replace(old, neu);
  fs.writeFileSync(file, t, 'utf8');
  console.log('OK 2: reactStrictMode false');
} else {
  console.log('FAIL 2: next.config.ts 结构不符');
  console.log('实际内容：');
  console.log(t);
}
