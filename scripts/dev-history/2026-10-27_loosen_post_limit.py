from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\community\controller\PostController.java")
text = p.read_text(encoding="utf-8")

old_limit = '@RateLimit(dimension = RateLimit.Dimension.USER, key = "post-create", limit = 10, windowSeconds = 60)'
new_limit = '@RateLimit(dimension = RateLimit.Dimension.USER, key = "post-create", limit = 100, windowSeconds = 60)'

if old_limit in text:
    text = text.replace(old_limit, new_limit)
    p.write_text(text, encoding="utf-8")
    print("✅ 已成功将发布作品的限流上限调整为 100 次/分钟！")
else:
    print("⚠️ 未找到目标代码，可能格式有变")