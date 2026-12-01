from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 包含"我的文件"以及其他可能遗漏的社区展示页
files = [
    base / "app" / "(main)" / "my" / "files" / "page.tsx",
    base / "app" / "community" / "posts" / "page.tsx",
    base / "app" / "community" / "search" / "page.tsx",
    base / "app" / "community" / "tags" / "page.tsx",
    base / "app" / "(main)" / "profile" / "[username]" / "page.tsx"
]

for p in files:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")
    original = text
    
    # 1. 将 grid-cols-4 相关的全部替换为 5
    text = re.sub(r'(?<![\w-])grid-cols-4(?![\w-])', 'grid-cols-5', text)
    text = re.sub(r'(?<![\w-])lg:grid-cols-4(?![\w-])', 'lg:grid-cols-5', text)
    text = re.sub(r'(?<![\w-])md:grid-cols-4(?![\w-])', 'md:grid-cols-5', text)
    text = re.sub(r'(?<![\w-])xl:grid-cols-4(?![\w-])', 'xl:grid-cols-5', text)
    
    # 2. 针对“我的文件”卡片图片加内边距
    if "my" in p.parts and "files" in p.parts:
        # 找到卡片里的 img 标签，如果原本是 w-full h-full object-cover 等，改为在父级容器加 p-3
        # 或者直接在 img 上补充 p-3 object-contain
        # 建议方案：找包裹图片的 div，给个 p-3 背景色，然后 img 设为 w-full h-full object-contain
        old_img_container = r'<div className="relative aspect-\[[^\]]+\][^>]*>.*?<img[^>]+>'
        
        # 针对你的代码结构，通常图片是这样渲染的：
        # <img src={...} className="absolute inset-0 w-full h-full object-cover" /> (或类似)
        # 我们把它改成留白的
        text = text.replace('className="absolute inset-0 w-full h-full object-cover"', 'className="absolute inset-0 w-full h-full object-contain p-3"')
        text = text.replace('className="w-full h-full object-cover"', 'className="w-full h-full object-contain p-3"')
        # 给外层的父容器加一点背景色，衬托内边距
        text = text.replace('className="relative aspect-square overflow-hidden bg-white/5', 'className="relative aspect-square overflow-hidden bg-white/5 p-3 flex items-center justify-center')
        text = text.replace('className="relative w-full overflow-hidden bg-white/5', 'className="relative w-full overflow-hidden bg-white/5 p-3 flex items-center justify-center')

    if text != original:
        p.write_text(text, encoding="utf-8")
        print(f"✅ 已优化 {p.name}")
    else:
        print(f"= {p.name} 未发生变化")
