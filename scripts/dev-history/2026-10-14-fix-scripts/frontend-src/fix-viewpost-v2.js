const fs = require('fs');
const file = 'app/community/post/[id]/page.tsx';
const lines = fs.readFileSync(file, 'utf8').split('\n');

// 1. 定位 viewPost 所在行
const viewIdx = lines.findIndex(l => l.includes('viewPost(postId)'));
if (viewIdx < 0) {
  console.log('FAIL: viewPost(postId) 找不到，请贴出该文件前 200 行');
  process.exit(1);
}
console.log('viewPost 在第', viewIdx + 1, '行');

// 2. 向上找 useEffect 开始
let startIdx = viewIdx;
while (startIdx > 0 && !lines[startIdx].includes('useEffect')) startIdx--;
if (!lines[startIdx].includes('useEffect')) {
  console.log('FAIL: 未找到上方 useEffect');
  process.exit(1);
}

// 3. 向上吃掉紧邻的注释行
let commentIdx = startIdx;
while (commentIdx > 0 && lines[commentIdx - 1].trim().startsWith('//')) commentIdx--;
console.log('useEffect 起始（含注释）第', commentIdx + 1, '行');

// 4. 向下找 `}, [postId]);`
let endIdx = viewIdx;
while (endIdx < lines.length && !/^\s*\}, \[postId\]\);/.test(lines[endIdx])) endIdx++;
if (endIdx >= lines.length) {
  console.log('FAIL: 未找到 useEffect 结束 }, [postId]);');
  process.exit(1);
}
console.log('useEffect 结束第', endIdx + 1, '行');

// 5. 打印原代码（方便你对照）
console.log('\n===== 替换前 =====');
console.log(lines.slice(commentIdx, endIdx + 1).join('\n'));
console.log('===== 替换前结束 =====\n');

// 6. 用唯一正确版本替换
const newBlock = [
  '  // 浏览量上报（同 tab 内同 post 只上报一次；cmd+R 刷新不算新会话）',
  '  useEffect(() => {',
  '    if (!postId || isNaN(postId)) return;',
  "    const key = 'vg_view_post_' + postId;",
  '    try {',
  '      if (sessionStorage.getItem(key)) return;',
  "      sessionStorage.setItem(key, '1');",
  '    } catch {',
  '      // sessionStorage 不可用（隐私模式）时退化为组件内 ref',
  '      if (viewReportedRef.current) return;',
  '      viewReportedRef.current = true;',
  '    }',
  '    viewPost(postId).then(() => bumpCommunity()).catch(() => {',
  '      // 请求失败：回滚标记，下次进入可重试',
  "      try { sessionStorage.removeItem(key); } catch {}",
  '    });',
  '  }, [postId]);',
];

const newLines = [
  ...lines.slice(0, commentIdx),
  ...newBlock,
  ...lines.slice(endIdx + 1),
];

fs.writeFileSync(file, newLines.join('\n'), 'utf8');
console.log('OK 替换完成');
