from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-to-svg\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 恢复被删掉的 preloadImage 调用
text = text.replace(
    "// 预加载已移除，避免大图阻塞主线程导致掉帧",
    "await Promise.all([preloadImage(assetUrl(res.originalUrl)), preloadImage(assetUrl(res.svgUrl))]);"
)

# 2. 删除强行加入的“兜底计算”代码块
# 我们通过正则匹配那两大段 if 块，把它们彻底删掉
pattern = r"\s*// 兜底：如果后端没返回宽高，前端自己去读[\s\S]*?\}\s*// 兜底：如果没返回文件大小，通过 HEAD 请求拿[\s\S]*?\}\s*\}"

if re.search(pattern, text):
    text = re.sub(pattern, "", text)
    print("✅ 已删除“兜底计算”代码块")
else:
    print("⚠️ 没找到兜底代码块，可能格式有变")

# 3. 确保 import 还在（万一之前被删了）
if "preloadImage" in text and "import { preloadImage }" not in text:
    text = text.replace("import { assetUrl }", "import { preloadImage } from '@/lib/utils/preload';\nimport { assetUrl }")

p.write_text(text, encoding="utf-8")
print("✅ 已恢复 preloadImage 调用，撤销完成！")