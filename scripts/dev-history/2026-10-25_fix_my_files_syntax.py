from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
text = p.read_text(encoding="utf-8")

# 修复被破坏的 className 语法
# 错误示例: <div className= bg-black/20 "relative aspect-square bg-white/[0.02] bg-white/5 border...
# 正确示例: <div className="relative aspect-square bg-black/20 border...

# 1. 找到行首错误的 className= 替换为正确的开头
text = text.replace('className= bg-black/20 "', 'className="bg-black/20 ')

# 2. 清理重复或冗余的背景色类名（如 bg-white/[0.02] bg-white/5）
text = text.replace('relative aspect-square bg-white/[0.02] bg-white/5 border', 'relative aspect-square bg-black/20 border')
text = text.replace('relative aspect-video bg-white/[0.02] bg-white/5 border', 'relative aspect-video bg-black/20 border')

p.write_text(text, encoding="utf-8")
print("✅ 已修复 page.tsx 的 className 语法错误")