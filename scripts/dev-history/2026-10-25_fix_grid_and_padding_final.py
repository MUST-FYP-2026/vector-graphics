from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

files = [
    base / "app" / "community" / "posts" / "page.tsx",
    base / "app" / "community" / "search" / "page.tsx",
    base / "app" / "community" / "tags" / "page.tsx",
    base / "app" / "(main)" / "profile" / "[username]" / "page.tsx",
    base / "app" / "(main)" / "my" / "files" / "page.tsx"
]

print("===== 1. 强制修改网格为 5 列 =====")
for p in files:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")
    
    # 无论原来写的是什么，只要是 grid-cols 就追加 lg:grid-cols-5，或者把 3/4 替换为 5
    # 最稳妥的做法：直接找 class="grid ..."
    def replace_grid(match):
        cls = match.group(1)
        if "grid-cols" in cls:
            # 移除已有的列数定义，统一换成 2/3/5
            cls = re.sub(r'(sm|md|lg|xl)?:?grid-cols-[0-9]+', '', cls)
            cls = re.sub(r'\s+', ' ', cls).strip() + " grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
        return f'className="{cls}"'

    new_text = re.sub(r'className="([^"]*grid[^"]*)"', replace_grid, text)
    
    if new_text != text:
        p.write_text(new_text, encoding="utf-8")
        print(f"✅ {p.name} 网格已修改")

print("\n===== 2. 调整「我的文件」的图片留白 =====")
p_files = base / "app" / "(main)" / "my" / "files" / "page.tsx"
if p_files.exists():
    text = p_files.read_text(encoding="utf-8")
    
    # 把 p-2 改成 p-4（让留白变大）
    text = text.replace('className="w-full h-full object-contain p-2"', 'className="w-full h-full object-contain p-4"')
    
    # 寻找包裹 img 的父级 div，如果它有 aspect-square 等类名，加个背景色让它有框的感觉
    text = re.sub(r'className="relative[^"]*aspect-square[^"]*"', lambda m: m.group(0).replace('"', ' bg-black/20 "'), text)
    text = re.sub(r'className="relative[^"]*aspect-video[^"]*"', lambda m: m.group(0).replace('"', ' bg-black/20 "'), text)
    
    p_files.write_text(text, encoding="utf-8")
    print("✅ 已把图片内边距改为 p-4，并加上了深色背景底板")