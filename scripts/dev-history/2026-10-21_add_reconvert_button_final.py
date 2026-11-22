import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

def patch_file(filepath, old_keyword, new_btn_name, handler_name):
    p = Path(filepath)
    text = p.read_text(encoding="utf-8")
    
    # 1. 补全 imports
    icon_match = re.search(r"import\s+\{([^}]+)\}\s+from\s+['\"]lucide-react['\"];", text)
    if icon_match:
        icons = icon_match.group(1)
        missing = []
        if "Loader2" not in icons: missing.append("Loader2")
        if "Sparkles" not in icons: missing.append("Sparkles")
        if missing:
            new_import = f"import {{{icons}, {', '.join(missing)} }} from 'lucide-react';"
            text = text.replace(icon_match.group(0), new_import)
            print(f"+ {p.name}: 补全图标 import")

    # 2. 用正则匹配原来的 clearAll 按钮
    # 它大概长这样:
    # <button onClick={clearAll} className="...">
    #   <RefreshCw className="..." /> 转换新图片
    # </button>
    pattern = re.compile(
        r'(<button\s+onClick=\{clearAll\}.*?>\s*<RefreshCw.*?\/>\s*' + old_keyword + r'\s*</button>)',
        re.DOTALL
    )
    
    match = pattern.search(text)
    if not match:
        print(f"FAIL: {p.name} 未匹配到 {old_keyword} 按钮")
        return

    old_btn_code = match.group(1)
    
    # 缩进处理
    indent_match = re.search(r'^(\s*)<button', old_btn_code, re.MULTILINE)
    indent = indent_match.group(1) if indent_match else "                    "

    # 3. 构建新按钮
    new_btn_code = f"""<button 
{indent}  onClick={{(e) => {{ {handler_name}(e); if (!statsOpen) setStatsOpen(true); }}}} 
{indent}  disabled={{loading}} 
{indent}  className="text-sm text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors flex items-center gap-1.5 font-medium mr-2"
{indent}>
{indent}  {{loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}} {new_btn_name}
{indent}</button>
{indent}""" + old_btn_code

    text = text.replace(old_btn_code, new_btn_code)
    p.write_text(text, encoding="utf-8")
    print(f"+ {p.name}: 成功在 '{old_keyword}' 左侧插入 '{new_btn_name}' 按钮")

# 执行修改
patch_file(
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    "转换新图片",
    "重新转换",
    "handleConvert"
)

patch_file(
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx",
    "处理新图片",
    "重新超分",
    "handleUpscale"
)