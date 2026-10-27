from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 需要强制 5 列的页面
files = [
    base / "app" / "community" / "posts" / "page.tsx",
    base / "app" / "community" / "search" / "page.tsx",
    base / "app" / "community" / "tags" / "page.tsx",
    base / "app" / "(main)" / "profile" / "[username]" / "page.tsx",
    base / "app" / "(main)" / "my" / "files" / "page.tsx"
]

print("===== 1. 开始批量修改 5 列网格 =====")
for p in files:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")
    
    # 暴力匹配所有包含 grid-cols 的 class 字符串，强制改为 lg:grid-cols-5
    # 比如 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 -> grid-cols-2 md:grid-cols-3 lg:grid-cols-5
    # 或者 xl:grid-cols-5 保留
    def fix_grid(match):
        cls = match.group(1)
        if "grid-cols" not in cls: return match.group(0)
        if "posts" in p.name or "files" in p.name or "profile" in p.name:
            # 替换 3, 4 列为 5 列
            cls = re.sub(r'(?:sm|md|lg|xl):grid-cols-[34]', 'lg:grid-cols-5', cls)
            cls = re.sub(r'(?<![\w-])grid-cols-[34](?![\w-])', 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5', cls)
            # 去重
            cls = cls.replace("lg:grid-cols-5 lg:grid-cols-5", "lg:grid-cols-5")
        return f'className="{cls}"'
    
    new_text = re.sub(r'className="([^"]*grid[^"]*)"', fix_grid, text)
    
    if new_text != text:
        p.write_text(new_text, encoding="utf-8")
        print(f"✅ 已修改 {p.name} 的网格列数")

print("\n===== 2. 检查「我的文件」的图片代码 =====")
p_files = base / "app" / "(main)" / "my" / "files" / "page.tsx"
if p_files.exists():
    text = p_files.read_text(encoding="utf-8")
    # 找到所有 <img> 标签
    img_tags = re.findall(r'<img[^>]+>', text)
    for img in img_tags:
        print("现有图片标签:", img)
        
    # 强行替换图片样式，加上 padding 和 object-contain
    text = re.sub(r'className="([^"]*object-cover[^"]*)"', r'className="w-full h-full object-contain p-3"', text)
    # 如果包裹层没有背景色，给它加点 bg-white/5 方便看出留白
    text = text.replace('className="relative aspect-square', 'className="relative aspect-square bg-white/[0.02]')
    text = text.replace('className="relative aspect-video', 'className="relative aspect-video bg-white/[0.02]')
    
    p_files.write_text(text, encoding="utf-8")
    print("\n✅ 已强行给「我的文件」的图片加上 p-3 内边距和 object-contain")