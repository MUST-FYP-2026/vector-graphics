const fs = require('fs');
const file = 'app/community/page.tsx';
let text = fs.readFileSync(file, 'utf8');

// 1. 加 Bookmark 图标 import
if (!text.includes('Bookmark')) {
  text = text.replace(
    '  Heart, MessageCircle, Eye, Loader2, Plus,',
    '  Heart, MessageCircle, Eye, Loader2, Plus, Bookmark,'
  );
  console.log('OK 1a import Bookmark');
}

// 2. 替换统计块：Eye/Heart/MessageCircle → Eye/Heart/Bookmark/MessageCircle
const oldStat = `            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> {post.viewCount}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5" /> {post.likeCount}
            </span>
            <span className="flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5" /> {post.commentCount}
            </span>`;

const newStat = `            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> {post.viewCount}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5" /> {post.likeCount}
            </span>
            <span className="flex items-center gap-1">
              <Bookmark className="w-3.5 h-3.5" /> {post.favoriteCount}
            </span>
            <span className="flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5" /> {post.commentCount}
            </span>`;

if (text.includes(oldStat)) {
  text = text.replace(oldStat, newStat);
  console.log('OK 1b stat icons (Eye/Heart/Bookmark/MessageCircle)');
} else {
  console.log('WARN 1b: stat block not matched');
  // 打印附近内容帮助排查
  const idx = text.indexOf('<Eye className="w-3.5 h-3.5" />');
  if (idx >= 0) {
    console.log('Debug附近200字符：');
    console.log(text.substring(idx - 100, idx + 400));
  }
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 1');
