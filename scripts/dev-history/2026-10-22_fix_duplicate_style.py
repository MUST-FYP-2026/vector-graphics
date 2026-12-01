from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

pages = [
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
]

for p in pages:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")

    # 将刚刚多加的 style={{ transform: "translateZ(0)" }} 删掉
    # 因为原来的 style 里已经有 aspectRatio 和 contain 了，contain 本身就带硬件加速效果
    text = text.replace(' style={{ transform: "translateZ(0)" }}', '')
    
    p.write_text(text, encoding="utf-8")
    print(f"+ {p.name}: 移除了重复的 style 属性")
