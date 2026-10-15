const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/community/service/PostService.java';
let text = fs.readFileSync(file, 'utf8');

// 1. 加 import
if (!text.includes('import com.svgplatform.security.SecurityUtils;')) {
  text = text.replace(/^(package .+;)$/m, '$1\n\nimport com.svgplatform.security.SecurityUtils;');
  console.log('OK 1a import SecurityUtils');
}

// 2. 改 delete 判断
const oldAnchor = 'if (!post.getUserId().equals(userId)) {';
const newAnchor = '// 2026-10-13 admin can delete any post\n        boolean isAdmin = "admin".equalsIgnoreCase(SecurityUtils.currentUser().getRole());\n        if (!post.getUserId().equals(userId) && !isAdmin) {';
if (!text.includes('boolean isAdmin')) {
  if (text.includes(oldAnchor)) {
    text = text.replace(oldAnchor, newAnchor);
    console.log('OK 1b admin check');
  } else {
    console.log('FAIL 1b: anchor not found');
    process.exit(1);
  }
} else {
  console.log('SKIP 1b: already patched');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 1/4 PostService');
