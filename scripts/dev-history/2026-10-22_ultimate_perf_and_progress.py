from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

pages = [
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
]

for p in pages:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")

    # ==================== 1. 进度条等待图片渲染 ====================
    # 移除 handleConvert 里的 genProgress.close()，让进度条保持显示
    if "genProgress.close();" in text:
        # 只移除成功逻辑里的 close，保留 catch 里的
        # 找到成功的区块
        success_block = re.search(r"if \(res\.status === 'success'.*?\{.*?genProgress\.close\(\);", text, flags=re.DOTALL)
        if success_block:
            text = text.replace("genProgress.close();", "// genProgress.close(); 等待图片渲染完成后再关闭", 1)
            print(f"+ {p.name}: 移除了成功后的强制关闭进度条")

    # 找到 SVG 的 img 标签，加上 onLoad 关闭进度条，并解决 hover 卡顿
    old_img = """<img src={assetUrl(result.svgUrl)} alt="SVG" decoding="async" className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" />"""
    new_img = """<img 
                        src={assetUrl(result.svgUrl)} 
                        alt="SVG" 
                        decoding="async" 
                        onLoad={() => genProgress.close()}
                        className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" 
                      />"""
    
    # 兼容可能被上一步脚本改过的 img 标签
    if old_img in text:
        text = text.replace(old_img, new_img)
        print(f"+ {p.name}: 图片 onLoad 触发关闭进度条")
    else:
        # 如果是带 isSvgLoading 的版本
        pattern = r"<img\s+src=\{assetUrl\(result\.svgUrl\)\}.*?/>"
        if re.search(pattern, text, flags=re.DOTALL):
            text = re.sub(pattern, new_img, text, count=1, flags=re.DOTALL)
            print(f"+ {p.name}: 正则替换了 img 标签绑定 onLoad")

    # 解决鼠标悬停卡顿：给包着图片的 div 加上 transform 硬件加速
    old_hover = 'className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group"'
    new_hover = 'className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group" style={{ transform: "translateZ(0)" }}'
    if old_hover in text:
        text = text.replace(old_hover, new_hover)
        print(f"+ {p.name}: 增加了 translateZ(0) 硬件加速解决 hover 卡顿")

    p.write_text(text, encoding="utf-8")

# ==================== 2. 解决超分 PNG 预览的 hover 卡顿 ====================
# 超分页面的 resultUrl 是 PNG，同样加上硬件加速
p_up = pages[1]
if p_up.exists():
    t_up = p_up.read_text(encoding="utf-8")
    # 找到超分后图的外框
    t_up = t_up.replace(
        'className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group"',
        'className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group" style={{ transform: "translateZ(0)" }}'
    )
    p_up.write_text(t_up, encoding="utf-8")
