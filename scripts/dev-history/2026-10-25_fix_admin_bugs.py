from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\admin\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 修复背景图路径
if "import { assetUrl }" not in text:
    text = text.replace("import ", "import { assetUrl } from '@/lib/api/client';\nimport ", 1)

old_src = "src={data.bgImageUrl.startsWith('http') ? data.bgImageUrl : (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080') + data.bgImageUrl}"
new_src = "src={assetUrl(data.bgImageUrl) || ''}"
if old_src in text:
    text = text.replace(old_src, new_src)
    print("+ 已修复背景图加载路径")
else:
    print("WARN: 未找到匹配的背景图路径代码")

# 2. 美化透明度滑动条（解决黄色大方块问题）
old_slider = """              <input
                type="range"
                min={0.05} max={1} step={0.05}
                value={data.bgOpacity ?? 0.3}
                onChange={(e) => setData({ ...data, bgOpacity: Number(e.target.value) })}
                className="w-full h-1 cursor-pointer"
                style={{ accentColor: '#f9cf00' }}
              />"""

new_slider = """              <div className="relative flex items-center w-full h-4">
                <input
                  type="range"
                  min={0.05} max={1} step={0.05}
                  value={data.bgOpacity ?? 0.3}
                  onChange={(e) => setData({ ...data, bgOpacity: Number(e.target.value) })}
                  className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer outline-none
                             [&::-webkit-slider-thumb]:appearance-none 
                             [&::-webkit-slider-thumb]:w-3.5 
                             [&::-webkit-slider-thumb]:h-3.5 
                             [&::-webkit-slider-thumb]:rounded-full 
                             [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                             [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.8)]
                             [&::-webkit-slider-thumb]:transition-transform
                             hover:[&::-webkit-slider-thumb]:scale-125"
                />
              </div>"""

if old_slider in text:
    text = text.replace(old_slider, new_slider)
    print("+ 已美化透明度滑动条，消除了黄色方块")
else:
    print("WARN: 未找到滑块代码，可能格式有变")

p.write_text(text, encoding="utf-8")