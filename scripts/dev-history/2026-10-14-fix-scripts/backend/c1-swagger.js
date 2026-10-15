const fs = require('fs');

// 1. application.yml 里把 springdoc 默认禁用
const yml = 'src/main/resources/application.yml';
let t = fs.readFileSync(yml, 'utf8');
const old1 = `springdoc:
  swagger-ui:
    path: /swagger-ui.html
  api-docs:
    path: /v3/api-docs`;
const new1 = `# 2026-10-13 prod safety: default OFF. Override in application-dev.yml for local dev.
springdoc:
  api-docs:
    enabled: false
    path: /v3/api-docs
  swagger-ui:
    enabled: false
    path: /swagger-ui.html`;
if (t.includes(new1)) {
  console.log('SKIP application.yml already patched');
} else if (t.includes(old1)) {
  t = t.replace(old1, new1);
  fs.writeFileSync(yml, t, 'utf8');
  console.log('OK 1a application.yml springdoc disabled by default');
} else {
  console.log('FAIL 1a: application.yml anchor not found');
}

// 2. application-dev.yml 里加 springdoc enabled: true
const dev = 'src/main/resources/application-dev.yml';
let d = fs.readFileSync(dev, 'utf8');
if (d.includes('springdoc:')) {
  console.log('SKIP application-dev.yml already has springdoc');
} else {
  d = d.replace(/\s*$/, '') + `\n\n# dev: enable swagger for local debugging\nspringdoc:\n  api-docs:\n    enabled: true\n  swagger-ui:\n    enabled: true\n`;
  fs.writeFileSync(dev, d, 'utf8');
  console.log('OK 1b application-dev.yml swagger enabled');
}
