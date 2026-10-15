const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/admin/service/AdminPostService.java';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('commentMapper')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

// 1. 加 import CommentMapper
const anchor1 = 'import com.svgplatform.modules.community.repository.PostTagMapper;';
if (!text.includes('import com.svgplatform.modules.community.repository.CommentMapper;')) {
  text = text.replace(anchor1, 'import com.svgplatform.modules.community.repository.CommentMapper;\n' + anchor1);
  console.log('OK 1a import CommentMapper');
}

// 2. 加字段
const anchor2 = 'private final PostTagMapper postTagMapper;';
if (text.includes(anchor2) && !text.includes('private final CommentMapper commentMapper;')) {
  text = text.replace(anchor2, anchor2 + '\n    private final CommentMapper commentMapper;');
  console.log('OK 1b field commentMapper');
}

// 3. delete 方法里加删评论（在删 postTagMapper 之前）
const anchor3 = `        // \u5220\u5173\u8054`;
if (!text.includes('commentMapper.delete')) {
  // 找 "postTagMapper.delete" 那一行前面插入
  const delAnchor = 'postTagMapper.delete(new LambdaQueryWrapper<PostTag>().eq(PostTag::getPostId, postId));';
  if (text.includes(delAnchor)) {
    text = text.replace(delAnchor,
      'commentMapper.delete(new LambdaQueryWrapper<com.svgplatform.modules.community.entity.Comment>().eq(com.svgplatform.modules.community.entity.Comment::getPostId, postId));\n        ' + delAnchor);
    console.log('OK 1c delete comments');
  } else {
    console.log('WARN 1c: delete anchor not found (may use different code)');
  }
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE');
