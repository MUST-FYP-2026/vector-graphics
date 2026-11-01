from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 1. 修复 JSX 里的错误替换
text = text.replace('<Palette, SlidersHorizontal className=', '<Palette className=')
print("+ 修复了 JSX 中的图标语法")

# 2. 确保 import 中包含 SlidersHorizontal
if "SlidersHorizontal" not in text.split("from 'lucide-react';")[0]:
    # 找到从 lucide-react 导入的那一行
    match = re.search(r"import\s+\{([^}]+)\}\s+from\s+['\"]lucide-react['\"];", text)
    if match:
        icons = match.group(1)
        if "SlidersHorizontal" not in icons:
            new_import = f"import {{{icons.strip()}, SlidersHorizontal }} from 'lucide-react';"
            text = text.replace(match.group(0), new_import)
            print("+ 已补充 lucide-react 的 import")

p.write_text(text, encoding="utf-8")
print("OK: 修复完成")