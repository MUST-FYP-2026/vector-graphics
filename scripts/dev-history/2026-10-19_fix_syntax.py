from pathlib import Path
p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 修复多余的尾巴
bad_str = '<InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />} />'
good_str = '<InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />'

if bad_str in text:
    text = text.replace(bad_str, good_str)
    p.write_text(text, encoding="utf-8")
    print("OK: 语法已修复")
else:
    print("WARN: 未找到目标字符串，请手动检查 213 行")