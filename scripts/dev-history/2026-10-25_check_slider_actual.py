from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
text = p.read_text(encoding="utf-8")

print("===== 1. 滑块 Input 的完整代码 =====")
# 找包含 type="range" 的 input 块
pattern = r'<input[^>]*type="range"[^>]*>'
matches = re.finditer(pattern, text, flags=re.DOTALL)
for m in matches:
    print(m.group(0).strip())
    print("-" * 30)

print("\n===== 2. 网格容器的类名与样式 =====")
# 找包含 grid 和 style={{ gridTemplateColumns 的 div
pattern = r'<div[^>]*className="[^"]*grid[^"]*"[^>]*>'
matches = re.finditer(pattern, text)
for m in matches:
    if "gridTemplateColumns" in text[m.start():m.start()+300]: # 检查附近有没有 gridTemplate
        print(m.group(0))
        # 打印后面几行确保能看到 style
        start = m.start()
        end = text.find(">", start) + 1
        print(text[start:end+150].strip())
        print("-" * 30)

print("\n===== 3. cardWidth 的定义与更新函数 =====")
for line in text.splitlines():
    if "cardWidth" in line:
        print(line.strip())