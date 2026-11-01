from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\community\publish\page.tsx")
text = p.read_text(encoding="utf-8")

old_redirect = "router.push('/community/posts');"
new_redirect = "router.push('/community');"

if old_redirect in text:
    text = text.replace(old_redirect, new_redirect)
    p.write_text(text, encoding="utf-8")
    print("✅ 发布成功后的跳转已修改为：社区首页 (/community)")
else:
    print("⚠️ 未找到旧的跳转代码，请手动检查")