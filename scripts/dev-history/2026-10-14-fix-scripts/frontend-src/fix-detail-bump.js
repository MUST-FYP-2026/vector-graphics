const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
let text = fs.readFileSync(file, 'utf8');

// 1. 加 import
if (!text.includes('useCommunityRefresh')) {
  text = text.replace(
    "import { useRouter } from 'next/navigation';",
    "import { useRouter } from 'next/navigation';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  console.log('OK 3a import');
}

// 2. 加 hook 调用（在 component 内顶部）
if (!text.includes('useCommunityRefresh.getState()')) {
  // 找 "const [post, setPost] = useState<PostDetail | null>(null);" 前插入
  const anchor = "const [post, setPost] = useState<PostDetail | null>(null);";
  if (text.includes(anchor)) {
    // 只在组件内加一次常量，用于 bump
    const compAnchor = 'const router = useRouter();';
    if (text.includes(compAnchor) && !text.includes('const bumpCommunity')) {
      text = text.replace(compAnchor, compAnchor + '\n  const bumpCommunity = useCommunityRefresh((s) => s.bump);');
      console.log('OK 3b hook');
    }
  }
}

// 3. handleToggleLike 里成功后 bump
const likeAfter = 'if (nextLiked) await likePost(postId);\n      else await unlikePost(postId);';
const likeNew = 'if (nextLiked) await likePost(postId);\n      else await unlikePost(postId);\n      bumpCommunity();';

if (text.includes(likeAfter) && !text.includes('bumpCommunity();\n      } catch')) {
  text = text.replace(likeAfter, likeNew);
  console.log('OK 3c like bump');
}

// 4. handleToggleFavorite 里 bump
const favAfter = 'await unfavoritePost(postId);';
if (text.includes(favAfter)) {
  // 已经包含 await favoritePost，我简单在 unfavorite 后加 bump
  // 但更可靠是在 2 处都加。先找 unfavorite
}

// 5. 评论提交后 bump
const commentAfter = 'await createComment(postId, { content: commentText.trim() });';
if (text.includes(commentAfter)) {
  // 要找到该行后面的代码，看下一行是什么
  const re = new RegExp('(' + commentAfter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n)', 'g');
  if (!text.match(/bumpCommunity\(\);\n\s*\}/)) {
    // 简单插入
    text = text.replace(commentAfter, commentAfter + '\n        bumpCommunity();');
    console.log('OK 3d comment bump');
  }
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 3');
