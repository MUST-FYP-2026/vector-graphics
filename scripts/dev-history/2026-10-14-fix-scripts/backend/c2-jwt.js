const fs = require('fs');
const crypto = require('crypto');

const secret = crypto.randomBytes(64).toString('base64');
console.log('Generated 64-byte secret (base64, ' + secret.length + ' chars)');

const file = 'src/main/resources/application-dev.yml';
let text = fs.readFileSync(file, 'utf8');

const oldSec = 'secret: local-dev-secret-key-change-in-production-please-32bytes';
if (!text.includes(oldSec)) {
  console.log('WARN: old secret not found. Maybe already replaced?');
  process.exit(0);
}

const newSec = 'secret: ' + secret;
text = text.replace(oldSec, newSec);
fs.writeFileSync(file, text, 'utf8');
console.log('OK 2/3 JWT secret replaced in application-dev.yml');
console.log('New secret (keep for reference):');
console.log(secret);
