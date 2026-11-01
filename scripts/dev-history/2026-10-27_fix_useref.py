from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\community\posts\page.tsx")
text = p.read_text(encoding="utf-8")

# 如果没引入 useRef，就强制加上
if "useRef" not in text.split("from 'react'")[0]:
    # 匹配所有形式的 react 导入
    def fix_import(m):
        inner = m.group(1)
        if "useRef" not in inner:
            if inner.strip().endswith(','):
                return f"import {{ {inner.strip()} useRef }} from 'react';"
            else:
                return f"import {{ {inner.strip()}, useRef }} from 'react';"
        return m.group(0)

    text = re.sub(r"import\s+\{([^}]+)\}\s+from\s+'react';", fix_import, text)
    p.write_text(text, encoding="utf-8")
    print("✅ 已成功补全 useRef 的导入！")
else:
    print("= useRef 已经存在，无需修复")