from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 1. 在 image-to-svg 里移除 preloadImage
p_page = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")
old_preload = """        // 先预加载两张图
        try {
          await Promise.all([preloadImage(assetUrl(res.originalUrl)), preloadImage(assetUrl(res.svgUrl))]);
        } catch (err) { console.warn('预加载失败', err); }"""
new_preload = """        // 移除了 preloadImage，直接交给 img 标签去加载，避免大文件 fetch 超时和 CORS 报错"""
if old_preload in t_page:
    t_page = t_page.replace(old_preload, new_preload)
    print("+ image-to-svg/page.tsx: 移除了 preloadImage")

# 2. 在 image-upscale 里移除 preloadImage
p_up = base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
t_up = p_up.read_text(encoding="utf-8")
old_up_preload = """        try {
          await Promise.all([preloadImage(assetUrl(res.originalUrl)), preloadImage(assetUrl(res.resultUrl))]);
        } catch (err) { console.warn('预加载失败', err); }"""
new_up_preload = """        // 移除了 preloadImage，直接交给 img 标签加载"""
if old_up_preload in t_up:
    t_up = t_up.replace(old_up_preload, new_up_preload)
    print("+ image-upscale/page.tsx: 移除了 preloadImage")

p_page.write_text(t_page, encoding="utf-8")
p_up.write_text(t_up, encoding="utf-8")

# 3. 顺手清理所有没用的 import
for p in [p_page, p_up]:
    t = p.read_text(encoding="utf-8")
    if "preloadImage(" not in t:
        t = re.sub(r"import\s+\{.*?preloadImage.*?\}\s+from\s+['\"]@/lib/utils/preload['\"];\n", "", t)
        t = t.replace("import { preloadImage } from '@/lib/utils/preload';\n", "")
        p.write_text(t, encoding="utf-8")
        print(f"+ {p.name}: 清理了无用的 preloadImage import")