from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. image-to-svg/page.tsx ====================
p1 = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t1 = p1.read_text(encoding="utf-8")

old_btn = """                  <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" /> 转换新图片
                  </button>"""
                  
new_btn = """                  <button 
                    onClick={(e) => { handleConvert(e); if (!statsOpen) setStatsOpen(true); }} 
                    disabled={loading} 
                    className="text-sm text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors flex items-center gap-1.5 font-medium mr-2"
                  >
                    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} 重新转换
                  </button>
                  <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" /> 转换新图片
                  </button>"""

if old_btn in t1:
    t1 = t1.replace(old_btn, new_btn)
    p1.write_text(t1, encoding="utf-8")
    print("+ image-to-svg/page.tsx: 添加了重新转换按钮")
else:
    print("WARN: image-to-svg 未找到转换新图片按钮")

# ==================== 2. image-upscale/page.tsx ====================
p2 = base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
t2 = p2.read_text(encoding="utf-8")

old_up_btn = """                  <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" /> 处理新图片
                  </button>"""

new_up_btn = """                  <button 
                    onClick={(e) => { handleUpscale(e); if (!statsOpen) setStatsOpen(true); }} 
                    disabled={loading} 
                    className="text-sm text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors flex items-center gap-1.5 font-medium mr-2"
                  >
                    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} 重新超分
                  </button>
                  <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" /> 处理新图片
                  </button>"""

if old_up_btn in t2:
    t2 = t2.replace(old_up_btn, new_up_btn)
    p2.write_text(t2, encoding="utf-8")
    print("+ image-upscale/page.tsx: 添加了重新超分按钮")
else:
    print("WARN: image-upscale 未找到处理新图片按钮")
