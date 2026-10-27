from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
text = p.read_text(encoding="utf-8")

print("===== 1. cardWidth 状态定义 =====")
for line in text.splitlines():
    if "cardWidth" in line and "useState" in line:
        print(line.strip())

print("\n===== 2. 滑块 input 代码 =====")
# 找 input type="range"
for m in re.finditer(r'<input[^>]*type="range"[^>]*>', text):
    print(m.group(0))