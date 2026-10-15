const fs = require('fs');
const file = 'src/main/java/com/svgplatform/modules/admin/service/AdminPostService.java';
let text = fs.readFileSync(file, 'utf8');

// 把 commentMapper.delete(...) 改为 comment 批量改 status='deleted'
const oldDel = 'commentMapper.delete(new LambdaQueryWrapper<com.svgplatform.modules.community.entity.Comment>().eq(com.svgplatform.modules.community.entity.Comment::getPostId, postId));';
const newDel = `// 2026-10-13 \u8f6f\u5220\u9664\u8bc4\u8bba\uff08\u6539 status\uff09\uff0c\u4fdd\u7559\u65b9\u4fbf\u540e\u7eed\u5ba1\u8ba1
        com.svgplatform.modules.community.entity.Comment commentUpdate = new com.svgplatform.modules.community.entity.Comment();
        commentUpdate.setStatus("deleted");
        commentMapper.update(commentUpdate,
                new com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper<com.svgplatform.modules.community.entity.Comment>()
                        .eq(com.svgplatform.modules.community.entity.Comment::getPostId, postId));`;

if (text.includes(oldDel)) {
  text = text.replace(oldDel, newDel);
  fs.writeFileSync(file, text, 'utf8');
  console.log('OK 2 comments soft-deleted with post');
} else if (text.includes('setStatus("deleted")') && text.includes('getPostId, postId')) {
  console.log('SKIP: already soft-delete');
} else {
  console.log('FAIL 2: anchor not found (need to check AdminPostService)');
}
