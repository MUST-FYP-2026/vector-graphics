from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 改回 2500 ====================
p_eng = base / "vectorizer" / "app" / "services" / "engines" / "vtracer_engine.py"
t_eng = p_eng.read_text(encoding="utf-8")
t_eng = re.sub(r"MAX_IMAGE_SIZE\s*=\s*\d+", "MAX_IMAGE_SIZE = 2500", t_eng)
p_eng.write_text(t_eng, encoding="utf-8")
print("+ 后端：MAX_IMAGE_SIZE 已改回 2500")

# ==================== 2. 修改前端文案 ====================
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

old_text = """              <span className="text-xs text-white/80 flex flex-col gap-0.5">
                <span>启用 AI 图像预处理</span>
                <span className="text-[10px] text-white/40">平滑噪点，减少碎片路径</span>
              </span>"""

new_text = """              <span className="text-xs text-white/80 flex flex-col gap-0.5">
                <span>引导滤波 + 颜色量化</span>
                <span className="text-[10px] text-white/40">保边平滑，减少碎片化路径</span>
              </span>"""

if old_text in t_panel:
    t_panel = t_panel.replace(old_text, new_text)
    p_panel.write_text(t_panel, encoding="utf-8")
    print("+ 前端：预处理开关文案已更新为具体算法名称")
else:
    print("WARN: 未找到目标 UI 文案，请检查")
