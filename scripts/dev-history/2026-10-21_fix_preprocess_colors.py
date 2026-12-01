from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")
text = p.read_text(encoding="utf-8")

old_k = "    k = max(4, min(32, int(color_precision * 4)))"
new_k = "    # 预处理色数上限提高到 128，防止过度吞色导致画面发灰\n    k = max(16, min(128, int(color_precision * 16)))"

if old_k in text:
    text = text.replace(old_k, new_k)
    p.write_text(text, encoding="utf-8")
    print("OK: 预处理的 K-Means 色数上限已提高到 128")
else:
    print("WARN: 未找到 k 值计算代码")