from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 恢复被隐藏的滑块
if '<input className="hidden" type="range"' in text:
    text = text.replace('<input className="hidden" type="range"', '<input type="range"')
    print("✅ 已恢复卡片大小控制滑块")

# 2. 恢复动态网格样式，并移除写死的 grid-cols-5
old_grid = '<div className="grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-5">'
new_grid = '<div className="grid gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))` }}>'
if old_grid in text:
    text = text.replace(old_grid, new_grid)
    print("✅ 已恢复动态网格布局逻辑")
else:
    # 兼容可能还有空格的写法
    text = re.sub(r'<div className="grid gap-5[^"]*">', new_grid, text, count=1)
    print("✅ 已通过正则恢复动态网格布局逻辑")

# 3. 把初始值从 260 改成 320，这样屏幕宽的时候默认就是 5 列
if "const [cardWidth, setCardWidth] = useState(260);" in text:
    text = text.replace("const [cardWidth, setCardWidth] = useState(260);", "const [cardWidth, setCardWidth] = useState(320);")
    print("✅ 已将默认卡片宽度设为 320px（默认显示 5 列）")

p.write_text(text, encoding="utf-8")
print("OK: 动态滑块与自适应网格已完美恢复！")