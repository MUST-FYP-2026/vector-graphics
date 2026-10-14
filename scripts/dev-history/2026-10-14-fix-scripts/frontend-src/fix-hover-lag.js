const fs = require('fs');

// 处理 image-to-svg 和 image-upscale 两个页面
const files = [
  'app/(main)/tools/image-to-svg/page.tsx',
  'app/(main)/tools/image-upscale/page.tsx',
];

for (const file of files) {
  let t = fs.readFileSync(file, 'utf8');

  // 找 <img src={assetUrl(result.xxxUrl)} ... />
  // 用行级替换：找到包含 assetUrl(result.originalUrl) 或 assetUrl(result.svgUrl) 的 <img>，加 pointer-events-none + contain
  const lines = t.split('\n');
  let changed = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('<img') && (line.includes('assetUrl(result.originalUrl)') || line.includes('assetUrl(result.svgUrl)') || line.includes('assetUrl(result.resultUrl)'))) {
      // 已经有 pointer-events-none 就跳过
      if (line.includes('pointer-events-none')) continue;
      // 加 pointer-events-none + 保留现有 class
      const m = line.match(/className="([^"]*)"/);
      if (m) {
        const newCls = m[1] + ' pointer-events-none select-none';
        lines[i] = line.replace(/className="[^"]*"/, `className="${newCls}"`);
        changed++;
      }
    }
  }
  if (changed > 0) {
    fs.writeFileSync(file, lines.join('\n'), 'utf8');
    console.log('OK 2: ' + file + ' (' + changed + ' img)');
  } else {
    console.log('SKIP 2: ' + file + ' (no change)');
  }
}

// 同时给父容器加 CSS containment
// 找 "cursor-zoom-in group" 的容器 div
for (const file of files) {
  let t = fs.readFileSync(file, 'utf8');

  const oldDiv = `className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group"`;
  const newDiv = `className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group"
                      style={{ aspectRatio: '1 / 1', contain: 'layout paint style' }}`;

  if (t.includes(oldDiv)) {
    // 注意原 div 后面已经跟了一个 style，要避免重复
    // 看当前文件是否已有 style={{ aspectRatio
    if (t.includes(oldDiv + ' style={{ aspectRatio: \'1 / 1\' }}')) {
      t = t.replace(
        oldDiv + ` style={{ aspectRatio: '1 / 1' }}`,
        newDiv
      );
      console.log('OK 2b: ' + file + ' container contain: strict');
    } else {
      // 直接替换 class 并加 style
      t = t.replace(oldDiv, newDiv);
      console.log('OK 2b: ' + file + ' (added style)');
    }
    fs.writeFileSync(file, t, 'utf8');
  } else {
    console.log('SKIP 2b: ' + file + ' container anchor not matched');
  }
}
