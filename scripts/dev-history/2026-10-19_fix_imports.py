import sys
import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
files = [
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx",
    base / "components" / "svg-to-png-panel.tsx"
]

for p in files:
    if not p.exists():
        print(f"FAIL: {p} 不存在")
        continue
    
    text = p.read_text(encoding="utf-8")
    
    # 正则匹配 import { ... } from 'lucide-react';
    pattern = r"import\s+\{([^}]+)\}\s+from\s+['\"]lucide-react['\"];"
    match = re.search(pattern, text, re.DOTALL)
    
    if match:
        icons_str = match.group(1)
        # 按逗号分隔，去除空白，过滤空字符串
        icons = [i.strip() for i in icons_str.split(',') if i.strip()]
        
        # 确保必要的图标存在
        required = ["ChevronRight", "ChevronLeft", "PanelRightOpen"]
        for req in required:
            if req not in icons:
                icons.append(req)
                
        # 重新拼接
        new_import = f"import {{ {', '.join(icons)} }} from 'lucide-react';"
        
        text = text.replace(match.group(0), new_import)
        p.write_bytes(text.encode("utf-8"))
        print(f"OK: {p.name} 的 lucide-react 导入已修复")
    else:
        print(f"WARN: {p.name} 中未找到 lucide-react 导入")
