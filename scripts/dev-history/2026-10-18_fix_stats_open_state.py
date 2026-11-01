import sys
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
files = [
    base / "components" / "svg-to-png-panel.tsx",
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
]

state_code = "  const [statsOpen, setStatsOpen] = useState(true);\n"

for p in files:
    if not p.exists():
        print(f"FAIL: {p} 不存在")
        continue
    
    text = p.read_text(encoding="utf-8")
    if "const [statsOpen, setStatsOpen]" in text:
        print(f"= {p.name} 已有 statsOpen，跳过")
        continue

    # 寻找任意一个 useState 的定义，插在它前面或后面
    lines = text.splitlines()
    inserted = False
    for i, line in enumerate(lines):
        if "useState(" in line and "const [" in line:
            lines.insert(i + 1, "  const [statsOpen, setStatsOpen] = useState(true);")
            inserted = True
            break

    if inserted:
        p.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"+ {p.name} 补全 statsOpen state")
    else:
        print(f"FAIL: {p.name} 未找到 useState 插入点")