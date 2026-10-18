const fs = require('fs');
const path = require('path');
const root = 'C:/Users/z1804/Desktop/vector-graphics/frontend/src';

// ================== 1. 首页图标统一 ==================
const homePath = path.join(root, 'app/community/page.tsx');
let home = fs.readFileSync(homePath, 'utf8');

// 1a. import 加 ThumbsUp（点赞用赞图标，和详情页一致）
const importRe = /import\s*\{([^}]+)\}\s*from\s*'lucide-react';/;
const m = home.match(importRe);
if (m) {
  let icons = m[1];
  if (!/\bThumbsUp\b/.test(icons)) {
    icons = icons.trim() + ', ThumbsUp';
    home = home.replace(importRe, `import { ${icons} } from 'lucide-react';`);
    console.log('OK 1a import ThumbsUp');
  } else {
    console.log('SKIP 1a ThumbsUp imported');
  }
}

// 1b. 点赞图标：Heart → ThumbsUp
if (/<Heart className="w-3\.5 h-3\.5" \/> \{post\.likeCount\}/.test(home)) {
  home = home.replace(
    /<Heart className="w-3\.5 h-3\.5" \/> \{post\.likeCount\}/,
    '<ThumbsUp className="w-3.5 h-3.5" /> {post.likeCount}'
  );
  console.log('OK 1b likes -> ThumbsUp');
}

// 1c. 在"评论"图标前插入"收藏"（Heart）
if (!home.includes('post.favoriteCount')) {
  const commentRe = /(<span className="flex items-center gap-1">\s*<MessageCircle className="w-3\.5 h-3\.5" \/> \{post\.commentCount\}<\/span>)/;
  if (commentRe.test(home)) {
    home = home.replace(
      commentRe,
      `<span className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5" /> {post.favoriteCount}
            </span>
            $1`
    );
    console.log('OK 1c favoriteCount inserted');
  } else {
    console.log('WARN 1c: comment span not matched');
  }
} else {
  console.log('SKIP 1c favoriteCount exists');
}

fs.writeFileSync(homePath, home, 'utf8');

// ================== 2. 详情页 import 检查 ==================
const detailPath = path.join(root, 'app/community/post/[id]/page.tsx');
let detail = fs.readFileSync(detailPath, 'utf8');

if (!detail.includes("from '@/stores/community-refresh-store'")) {
  const firstImport = detail.indexOf('import ');
  const eol = detail.indexOf('\n', firstImport);
  detail = detail.slice(0, eol + 1)
    + "import { useCommunityRefresh } from '@/stores/community-refresh-store';\n"
    + detail.slice(eol + 1);
  console.log('OK 2 detail import added');
} else {
  console.log('SKIP 2 detail import exists');
}

// ================== 3. 详情页浏览也触发刷新 ==================
if (detail.includes('viewPost(postId).then(() => bumpCommunity())')) {
  console.log('SKIP 3 viewPost already bumps');
} else if (detail.includes('viewPost(postId).catch(() => {})')) {
  detail = detail.replace(
    'viewPost(postId).catch(() => {})',
    'viewPost(postId).then(() => bumpCommunity()).catch(() => {})'
  );
  console.log('OK 3 viewPost -> bump');
} else {
  console.log('WARN 3: viewPost anchor not found');
}

fs.writeFileSync(detailPath, detail, 'utf8');

console.log('DONE');
