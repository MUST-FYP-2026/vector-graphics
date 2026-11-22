from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
files = [
    base / "app" / "community" / "posts" / "page.tsx",
    base / "app" / "community" / "publish" / "page.tsx",
    base / "app" / "community" / "search" / "page.tsx",
    base / "app" / "community" / "tags" / "page.tsx",
    base / "app" / "(main)" / "profile" / "[username]" / "page.tsx" # 顺便查一下个人主页
]

for p in files:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")
    
    # 正则匹配所有可能的 4 列类名并替换为 5 列
    # 匹配 md:grid-cols-4, lg:grid-cols-4, xl:grid-cols-4, 或者纯粹的 grid-cols-4
    new_text = re.sub(r'(?<![\w-])grid-cols-4(?![\w-])', 'grid-cols-5', text)
    # 如果有一些写死的前缀
    new_text = re.sub(r'(?<![\w-])lg:grid-cols-4(?![\w-])', 'lg:grid-cols-5', new_text)
    new_text = re.sub(r'(?<![\w-])md:grid-cols-4(?![\w-])', 'md:grid-cols-5', new_text)
    new_text = re.sub(r'(?<![\w-])xl:grid-cols-4(?![\w-])', 'xl:grid-cols-5', new_text)
    
    if new_text != text:
        p.write_text(new_text, encoding="utf-8")
        print(f"✅ 已修改 {p.name} 的网格列数")
    else:
        print(f"= {p.name} 未发现 4 列网格或被跳过")
