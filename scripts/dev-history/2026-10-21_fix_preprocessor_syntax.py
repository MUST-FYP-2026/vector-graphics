from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")
text = p.read_text(encoding="utf-8")

# 把多出来的括号删掉
text = text.replace("k = max(64, min(256, int(color_precision * 32)))))", "k = max(64, min(256, int(color_precision * 32)))")
p.write_text(text, encoding="utf-8")
print("OK: 语法错误已修复")