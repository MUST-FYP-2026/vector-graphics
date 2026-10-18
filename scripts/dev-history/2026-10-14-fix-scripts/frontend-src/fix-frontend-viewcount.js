const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
const lines = fs.readFileSync(file, 'utf8').split('\n');

// 1. 找 viewPost(postId) 那行
const viewIdx = lines.findIndex(l => l.includes('viewPost(postId)'));
if (viewIdx < 0) { console.log('FAIL: viewPost not found'); process.exit(1); }

// 2. 向上找 useEffect
let startIdx = viewIdx;
while (startIdx > 0 && !lines[startIdx].includes('useEffect')) startIdx--;

// 3. 向上吃注释
let commentIdx = startIdx;
while (commentIdx > 0 && lines[commentIdx - 1].trim().startsWith('//')) commentIdx--;

// 4. 向下找 }, [postId]);
let endIdx = viewIdx;
while (endIdx < lines.length && !/^\s*\}, \[postId\]\);/.test(lines[endIdx])) endIdx++;

console.log('=== 替换前 ===');
console.log(lines.slice(commentIdx, endIdx + 1).join('\n'));
console.log('==============');

// 5. 新块：保留 viewReportedRef 守卫 + 成功后本地 +1 + bump 首页
const newBlock = [
  '  // 浏览量上报（仅一次）',
  '  useEffect(() => {',
  '    if (!postId || isNaN(postId)) return;',
  '    if (viewReportedRef.current) return;',
  '    viewReportedRef.current = true;',
  '    viewPost(postId)',
  '      .then(() => {',
  '        // 本地 +1，让详情页立即显示新值',
  '        setPost((p) => (p ? { ...p, viewCount: (p.viewCount ?? 0) + 1 } : p));',
  '        // 触发社区首页/排行刷新',
  '        bumpCommunity();',
  '      })',
  '      .catch(() => {});',
  '  }, [postId]);',
];

const newLines = [...lines.slice(0, commentIdx), ...newBlock, ...lines.slice(endIdx + 1)];
fs.writeFileSync(file, newLines.join('\n'), 'utf8');
console.log('OK: viewPost + local +1 + bump');
