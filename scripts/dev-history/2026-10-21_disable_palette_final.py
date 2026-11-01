import re
from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 移除渲染调色盘的 UI 代码块
# 寻找 {variant === 'svg' && stats.colors && 开头，到对应的闭合 )}
pattern = r"\{variant === 'svg' && stats\.colors && stats\.colors\.length > 0 && \(.*?\n      \)\}"
new_text = re.sub(pattern, "", text, flags=re.DOTALL)

if new_text != text:
    p.write_text(new_text, encoding="utf-8")
    print("OK: 调色盘 UI 已彻底移除")
else:
    print("WARN: 没找到调色盘代码，可能已经被移除了")
