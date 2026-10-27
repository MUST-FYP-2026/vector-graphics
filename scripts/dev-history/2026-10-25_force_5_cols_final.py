from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 暴力移除动态 gridTemplateColumns 内联样式
# 匹配 <div className="..." style={{ gridTemplateColumns: `...` }}>
pattern = r'<div className="([^"]*grid[^"]*)"\s*style=\{\{\s*gridTemplateColumns:[^}]+\}\}\s*>'
replacement = r'<div className="\1 grid-cols-2 md:grid-cols-3 lg:grid-cols-5" >'
new_text, count = re.subn(pattern, replacement, text)

if count > 0:
    print(f"✅ 已移除动态网格样式，并强制改为 5 列（共替换 {count} 处）")
else:
    print("WARN: 没找到动态网格样式，可能已经被改过了")

# 2. 把控制卡片大小的滑块隐藏（用 hidden 类）
# 因为既然锁死 5 列，这个滑块就没用了，反而会误导用户
if 'type="range"' in new_text:
    # 找到包含 type="range" 的 input，直接替换为 hidden
    new_text = re.sub(
        r'<input\s+type="range"',
        r'<input className="hidden" type="range"',
        new_text
    )
    print("✅ 已隐藏控制卡片大小的滑块")
    
# 如果滑块外层有 div 包裹，也可以顺便隐藏掉，但直接隐藏 input 最简单有效

p.write_text(new_text, encoding="utf-8")