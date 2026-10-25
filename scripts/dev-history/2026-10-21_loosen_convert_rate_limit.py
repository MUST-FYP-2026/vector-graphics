from pathlib import Path

# 1. 直接修改 Controller 里的注解
p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\conversion\controller\ConversionController.java")
text = p.read_text(encoding="utf-8")

# 将 convert 的 limit 改为 1000
old_annotation = '@RateLimit(dimension = RateLimit.Dimension.USER, key = "convert", limit = 60, windowSeconds = 60)'
new_annotation = '@RateLimit(dimension = RateLimit.Dimension.USER, key = "convert", limit = 1000, windowSeconds = 60)'

if old_annotation in text:
    text = text.replace(old_annotation, new_annotation)
    p.write_text(text, encoding="utf-8")
    print("OK: 已将 convert 接口限流放宽至 1000 次/分钟")
else:
    # 兼容可能前面多加了空格的情况
    import re
    text = re.sub(r'key = "convert", limit = \d+', 'key = "convert", limit = 1000', text)
    p.write_text(text, encoding="utf-8")
    print("OK: 通过正则将 convert 接口限流放宽至 1000 次/分钟")