const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
const lines = fs.readFileSync(file, 'utf8').split('\n');

// 找 viewPost(postId) 那一行
const viewIdx = lines.findIndex(l => l.includes('viewPost(postId)'));
if (viewIdx < 0) { console.log('FAIL: viewPost not found'); process.exit(1); }

// 向上找 useEffect
let startIdx = viewIdx;
while (startIdx > 0 && !lines[startIdx].includes('useEffect')) startIdx--;

// 向上吃注释
let commentIdx = startIdx;
while (commentIdx > 0 && lines[commentIdx - 1].trim().startsWith('//')) commentIdx--;

// 向下找 }, [postId]);
let endIdx = viewIdx;
while (endIdx < lines.length && !/^\s*\}, \[postId\]\);/.test(lines[endIdx])) endIdx++;

console.log('=== 替换前（第 ' + (commentIdx+1) + ' 到 ' + (endIdx+1) + ' 行）===');
console.log(lines.slice(commentIdx, endIdx + 1).join('\n'));
console.log('===');

// 替换为 HEAD 版本的原始逻辑（完全一致）
const newBlock = [
  '  // 浏览量上报（仅一次）',
  '  useEffect(() => {',
  '    if (!postId || isNaN(postId)) return;',
  '    if (viewReportedRef.current) return;',
  '    viewReportedRef.current = true;',
  '    viewPost(postId).catch(() => {});',
  '  }, [postId]);',
];

const newLines = [...lines.slice(0, commentIdx), ...newBlock, ...lines.slice(endIdx + 1)];
fs.writeFileSync(file, newLines.join('\n'), 'utf8');
console.log('OK: viewPost 已恢复为原始逻辑');
