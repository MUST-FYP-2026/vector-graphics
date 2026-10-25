from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 彻底清理 preloadImage ====================
for p in [base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx", base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"]:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")
    # 删掉 try catch 里的 preloadImage 调用
    text = re.sub(r"\s*try \{\s*await Promise\.all\(\[preloadImage.*?\]\);\s*\} catch \(err\) \{ console\.warn\('预加载失败', err\); \}", "", text, flags=re.DOTALL)
    # 删掉 import
    text = text.replace("import { preloadImage } from '@/lib/utils/preload';\n", "")
    p.write_text(text, encoding="utf-8")
    print(f"+ {p.name}: 清除了 preloadImage")

# ==================== 2. 修复 getFileSize 避免报错 ====================
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
text = p_panel.read_text(encoding="utf-8")

# 把原来的 HEAD 请求逻辑直接改成必定返回 null，或者安全捕获
old_get = """async function getFileSize(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = res.headers.get('content-length');
    if (len) return parseInt(len, 10);
  } catch {}

  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return blob.size;
  } catch {
    return null;
  }
}"""
new_get = """async function getFileSize(url: string): Promise<number | null> {
  // 由于大文件跨域请求容易被后端拦截（403）或导致主线程卡顿，
  // 这里直接跳过前端获取，返回 null，依赖后端以后在接口里返回文件大小。
  return null;
}"""

if old_get in text:
    text = text.replace(old_get, new_get)
    print("+ 绕过了前端 HEAD 请求，消除 403 报错")
else:
    print("WARN: 未找到 getFileSize 函数，可能已经被修改过了")

p_panel.write_text(text, encoding="utf-8")