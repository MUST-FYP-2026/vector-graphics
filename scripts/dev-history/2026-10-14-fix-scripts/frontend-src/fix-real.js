const fs = require('fs');
const path = require('path');

// ========== 1. 首页：加收藏图标 ==========
const homePath = 'app/community/page.tsx';
let home = fs.readFileSync(homePath, 'utf8');

if (home.includes('post.favoriteCount')) {
  console.log('SKIP 1: favoriteCount exists');
} else {
  const anchor = `<span className="flex items-center gap-1">
            <MessageCircle className="w-3.5 h-3.5" /> {post.commentCount}
          </span>`;
  if (home.includes(anchor)) {
    const insert = `<span className="flex items-center gap-1">
            <Heart className="w-3.5 h-3.5" /> {post.favoriteCount}
          </span>
          ` + anchor;
    home = home.replace(anchor, insert);
    fs.writeFileSync(homePath, home, 'utf8');
    console.log('OK 1: favoriteCount inserted');
  } else {
    console.log('FAIL 1: MessageCircle anchor not found');
    // 打印附近排查
    const idx = home.indexOf('<MessageCircle className="w-3.5 h-3.5"');
    if (idx >= 0) console.log('DEBUG:', JSON.stringify(home.substring(idx - 80, idx + 80)));
  }
}

// ========== 2. 详情页：浏览/收藏/评论都加 bump ==========
const detailPath = 'app/community/post/[id]/page.tsx';
let detail = fs.readFileSync(detailPath, 'utf8');

// 2a. viewPost 后加 bump
if (detail.includes('viewPost(postId).then(() => bumpCommunity())')) {
  console.log('SKIP 2a: viewPost already bumps');
} else if (detail.includes('viewPost(postId).catch(() => {})')) {
  detail = detail.replace(
    'viewPost(postId).catch(() => {})',
    'viewPost(postId).then(() => bumpCommunity()).catch(() => {})'
  );
  console.log('OK 2a: viewPost -> bump');
} else {
  console.log('FAIL 2a: viewPost anchor not found');
}

// 2b. favoritePost 后加 bump
if (detail.includes('await favoritePost(postId, folderId ?? undefined);\n      bumpCommunity();')) {
  console.log('SKIP 2b: favorite already bumps');
} else if (detail.includes('await favoritePost(postId, folderId ?? undefined);')) {
  detail = detail.replace(
    'await favoritePost(postId, folderId ?? undefined);',
    'await favoritePost(postId, folderId ?? undefined);\n      bumpCommunity();'
  );
  console.log('OK 2b: favoritePost -> bump');
} else {
  console.log('FAIL 2b: favoritePost anchor not found');
}

// 2c. unfavoritePost 后加 bump
if (detail.includes('await unfavoritePost(postId);\n')) {
  // 检查下一行是否是 bump
  const idx = detail.indexOf('await unfavoritePost(postId);');
  const after = detail.substring(idx, idx + 80);
  if (after.includes('bumpCommunity')) {
    console.log('SKIP 2c: unfavorite already bumps');
  } else {
    detail = detail.slice(0, idx + 'await unfavoritePost(postId);'.length)
      + '\n          bumpCommunity();'
      + detail.slice(idx + 'await unfavoritePost(postId);'.length);
    console.log('OK 2c: unfavoritePost -> bump');
  }
} else {
  console.log('FAIL 2c: unfavoritePost anchor not found');
}

// 2d. createComment 后加 bump
if (detail.includes('await createComment(postId, { content: commentText.trim() });')) {
  const idx = detail.indexOf('await createComment(postId, { content: commentText.trim() });');
  const after = detail.substring(idx, idx + 200);
  if (after.includes('bumpCommunity')) {
    console.log('SKIP 2d: comment already bumps');
  } else {
    detail = detail.slice(0, idx + 'await createComment(postId, { content: commentText.trim() });'.length)
      + '\n      bumpCommunity();'
      + detail.slice(idx + 'await createComment(postId, { content: commentText.trim() });'.length);
    console.log('OK 2d: createComment -> bump');
  }
} else {
  console.log('FAIL 2d: createComment anchor not found');
}

fs.writeFileSync(detailPath, detail, 'utf8');

console.log('DONE');
