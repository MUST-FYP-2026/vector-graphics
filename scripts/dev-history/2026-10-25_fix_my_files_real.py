from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 干掉动态的 gridTemplateColumns 内联样式
# 找到 <div className="grid gap-5" style={{...}}> 替换为固定的 5 列
old_grid = re.search(r'<div className="grid gap-5"\s+style=\{\{\s*gridTemplateColumns:[^}]+\}\}\s*>', text)
if old_grid:
    text = text.replace(old_grid.group(0), '<div className="grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">')
    print("✅ 已移除动态列数控制，强制改为固定 5 列")

# 2. 修复 910 行那个被搞乱的图片容器
bad_container = 'className="bg-black/20 relative aspect-square bg-black/20 border-b border-white/5 overflow-hidden group rounded-t-2xl bg-black/20 "'
good_container = 'className="relative aspect-square bg-black/20 border-b border-white/5 overflow-hidden group rounded-t-2xl p-4"'
if bad_container in text:
    text = text.replace(bad_container, good_container)
    print("✅ 已修复图片容器的重复类名，并加入了 p-4 内边距")
else:
    # 兜底，如果因为空格不完全匹配，直接清理所有的 bg-black/20
    text = re.sub(r'className="([^"]*)aspect-square([^"]*)"', r'className="relative aspect-square bg-black/20 border-b border-white/5 overflow-hidden group rounded-t-2xl p-4"', text, count=1)
    print("✅ 已通过正则修复图片容器并加上了 p-4 内边距")

# 3. 确保内部的图片能够正确缩放
text = text.replace('className="w-full h-full object-contain p-2"', 'className="w-full h-full object-contain"')
text = text.replace('className={`w-full h-full object-contain cursor-zoom-in transition-all', 'className={`w-full h-full object-contain cursor-zoom-in transition-all')

p.write_text(text, encoding="utf-8")