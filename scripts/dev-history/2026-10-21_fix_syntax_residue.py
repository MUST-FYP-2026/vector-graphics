from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

bad_str = '<InfoRow label={t.pathCount} value={String(stats.pathCount)} />} />'
good_str = '<InfoRow label={t.pathCount} value={String(stats.pathCount)} />'

if bad_str in text:
    text = text.replace(bad_str, good_str)
    p.write_text(text, encoding="utf-8")
    print("OK: 第 509 行语法残渣已清理")
else:
    print("WARN: 没找到该错误字符串，请手动检查")