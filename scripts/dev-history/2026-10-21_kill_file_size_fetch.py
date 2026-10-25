from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 1. 暴力移除 getFileSize 的调用
if "const size = url ? await getFileSize(url) : null;" in text:
    text = text.replace("const size = url ? await getFileSize(url) : null;", "const size = null; // 禁用前端获取大小，防止跨域 403")
    print("+ 已移除 ResultStats 中的 getFileSize 调用")
else:
    # 兼容性正则匹配
    text = re.sub(r"const size = url \? await getFileSize\(url\) : null;", "const size = null;", text)

# 2. 暴力移除 SvgResultStats 里的 fetch(pngUrl) 逻辑
old_png_fetch = """    fetch(pngUrl)
      .then((r) => r.blob())
      .then((b) => { if (!cancelled) setPngSize(b.size); })
      .catch(() => { if (!cancelled) setPngSize(null); });"""
if old_png_fetch in text:
    text = text.replace(old_png_fetch, "    setPngSize(null); // 禁用前端获取大小，防止跨域 403")
    print("+ 已移除 SvgResultStats 中的 fetch 调用")

# 3. 彻底删除 getFileSize 的定义（防止它被意外调用）
text = re.sub(r"async function getFileSize\(url: string\): Promise<number \| null> \{.*?\n\}", "", text, flags=re.DOTALL)
text = re.sub(r"async function fetchContentLength\(url: string\): Promise<number \| null> \{.*?\n\}", "", text, flags=re.DOTALL)

p.write_text(text, encoding="utf-8")
print("OK: 所有跨域获取大小的逻辑已彻底清理")