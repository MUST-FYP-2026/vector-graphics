const fs = require('fs');
const path = require('path');
const root = 'C:/Users/z1804/Desktop/vector-graphics/frontend/src';
const out = [];

// ===== [1] tags/page.tsx Link 结构 =====
out.push('===== [1] tags/page.tsx 的 tag Link =====');
const tags = fs.readFileSync(path.join(root, 'app/community/tags/page.tsx'), 'utf8').split('\n');
tags.forEach((l, i) => { if (/href|Link|tagId|router\.push/.test(l)) out.push((i+1) + ': ' + l.trim()); });

// ===== [2] posts/page.tsx 前 60 行 =====
out.push('\n===== [2] posts/page.tsx 前 60 行 =====');
const posts = fs.readFileSync(path.join(root, 'app/community/posts/page.tsx'), 'utf8').split('\n');
posts.slice(0, 60).forEach((l, i) => out.push((i+1) + ': ' + l));

// ===== [3] posts/page.tsx 的 searchPagedPosts 调用 =====
out.push('\n===== [3] posts/page.tsx searchPagedPosts 调用 =====');
posts.forEach((l, i) => { if (/searchPagedPosts|tagId|searchParams|useEffect/.test(l)) out.push((i+1) + ': ' + l.trim()); });

// ===== [4] image-to-svg 悬停相关 =====
out.push('\n===== [4] image-to-svg 悬停/Viewer 段 =====');
const i2s = fs.readFileSync(path.join(root, 'app/(main)/tools/image-to-svg/page.tsx'), 'utf8').split('\n');
i2s.forEach((l, i) => { if (/onMouse|cursor-zoom|ImageViewer|setViewerSrc|openViewer|svgUrl/.test(l)) out.push((i+1) + ': ' + l.trim()); });

fs.writeFileSync('C:/Users/z1804/Desktop/debug2.txt', out.join('\n'), 'utf8');
console.log('输出已保存');
