const fs = require('fs');
const file = 'src/main/java/com/svgplatform/config/SecurityConfig.java';
let t = fs.readFileSync(file, 'utf8');

if (t.includes('config.setMaxAge')) {
  console.log('SKIP: already set');
  process.exit(0);
}

const old = 'config.setAllowCredentials(true);';
const neu = `config.setAllowCredentials(true);
        // 2026-10-14 preflight 缓存 24 小时（避免每次请求都 OPTIONS 预检）
        config.setMaxAge(86400L);`;

if (t.includes(old)) {
  t = t.replace(old, neu);
  fs.writeFileSync(file, t, 'utf8');
  console.log('OK 3: CORS maxAge 86400');
} else {
  console.log('FAIL 3: anchor not found');
}
