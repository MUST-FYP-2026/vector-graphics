const fs = require('fs');
const path = require('path');

const root = 'C:/Users/z1804/Desktop/vector-graphics/frontend/src';
const out = [];

function read(f) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) return '  [文件不存在]';
  return fs.readFileSync(p, 'utf8');
}

// [3] tags 页面
out.push('===== [3] tags/page.tsx 的 Link =====');
const tags = read('app/community/tags/page.tsx');
tags.split('\n').forEach((line, i) => {
  if (line.includes('Link') || line.includes('href=') || line.includes('router.push')) {
    out.push((i+1) + ': ' + line.trim());
  }
});

// [4] posts 页面 URL 参数
out.push('\n===== [4] posts/page.tsx 前 80 行 =====');
const posts = read('app/community/posts/page.tsx');
posts.split('\n').slice(0, 80).forEach((line, i) => out.push((i+1) + ': ' + line));

// [5] 转换页悬停
out.push('\n===== [5] image-to-svg 悬停/Viewer =====');
const i2s = read('app/(main)/tools/image-to-svg/page.tsx');
i2s.split('\n').forEach((line, i) => {
  if (/onMouse|cursor|ImageViewer|setViewerSrc|onClick.*(preview|viewer)/i.test(line)) {
    out.push((i+1) + ': ' + line.trim());
  }
});

// [6] upscale 页
out.push('\n===== [6] image-upscale 悬停 =====');
const ups = read('app/(main)/tools/image-upscale/page.tsx');
ups.split('\n').forEach((line, i) => {
  if (/onMouse|cursor|ImageViewer|setViewerSrc/i.test(line)) {
    out.push((i+1) + ': ' + line.trim());
  }
});

fs.writeFileSync('C:/Users/z1804/Desktop/debug-info.txt', out.join('\n'), 'utf8');
console.log('输出已保存，正在打开...');
