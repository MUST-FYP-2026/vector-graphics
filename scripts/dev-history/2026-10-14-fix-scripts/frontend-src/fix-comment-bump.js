const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let t = fs.readFileSync(file, 'utf8');

// createComment 多行匹配：匹配到右括号后再加 bump
if (t.includes('await createComment(postId, {\n          content: commentText.trim(),\n          parentId: replyTo?.id,\n        });\n        bumpCommunity();')) {
  console.log('SKIP: comment already bumps');
  process.exit(0);
}

const anchor = `await createComment(postId, {
          content: commentText.trim(),
          parentId: replyTo?.id,
        });`;
const neu = anchor + `
        bumpCommunity();`;

if (t.includes(anchor)) {
  t = t.replace(anchor, neu);
  fs.writeFileSync(file, t, 'utf8');
  console.log('OK createComment -> bump');
} else {
  console.log('FAIL: createComment anchor not found (check indentation)');
}
