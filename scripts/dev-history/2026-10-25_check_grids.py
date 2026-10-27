from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
files = [
    base / "app" / "community" / "posts" / "page.tsx",
    base / "app" / "community" / "search" / "page.tsx",
    base / "app" / "community" / "tags" / "page.tsx",
    base / "(main)" / "profile" / "[username]" / "page.tsx"
]

for p in files:
    if not p.exists():
        print(f"找不到文件: {p}")
        continue
    print(f"\n===== {p.name} =====")
    text = p.read_text(encoding="utf-8")
    
    # 找到所有 class 里包含 grid-cols 的行
    matches = re.finditer(r"className=\"([^\"]*grid-cols[^\"]*)\"", text)
    for m in matches:
        # 只打印包含 grid-cols 的类名部分
        cls = m.group(1)
        # 提取出附近的上下文
        print(f"找到: {cls}")