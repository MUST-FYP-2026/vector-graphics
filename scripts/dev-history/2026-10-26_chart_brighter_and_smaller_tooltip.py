from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\stats-banner.tsx")
text = p.read_text(encoding="utf-8")

# 1. 全局替换颜色为高亮色
# 小鸡黄 -> #FFEE00
# 天蓝 -> #00E5FF
# 翠绿 -> #00FF7F
text = text.replace('#FFD60A', '#FFEE00')
text = text.replace('#38BDF8', '#00E5FF')
text = text.replace('#34D399', '#00FF7F')

# 2. 缩小 Tooltip 尺寸与字号
old_tooltip = """          <g className="pointer-events-none">
            <rect 
              x={Math.max(padL, Math.min(hovered.x - 35, W - padR - 70))} 
              y={Math.max(5, hovered.y - 45)} 
              width="70" height="32" rx="4" 
              fill="#1a1c20" stroke="rgba(255,255,255,0.2)" 
            />
            <text 
              x={Math.max(padL + 35, Math.min(hovered.x, W - padR - 35))} 
              y={Math.max(17, hovered.y - 33)} 
              fill="rgba(255,255,255,0.6)" fontSize="10" textAnchor="middle"
            >
              {hovered.date}
            </text>
            <text 
              x={Math.max(padL + 35, Math.min(hovered.x, W - padR - 35))} 
              y={Math.max(30, hovered.y - 20)} 
              fill={hovered.color} fontSize="13" fontWeight="bold" textAnchor="middle"
            >
              {hovered.val}
            </text>
          </g>"""

new_tooltip = """          <g className="pointer-events-none">
            <rect 
              x={Math.max(padL, Math.min(hovered.x - 25, W - padR - 50))} 
              y={Math.max(5, hovered.y - 38)} 
              width="50" height="26" rx="4" 
              fill="rgba(20,20,25,0.95)" stroke="rgba(255,255,255,0.15)" 
            />
            <text 
              x={Math.max(padL + 25, Math.min(hovered.x, W - padR - 25))} 
              y={Math.max(15, hovered.y - 27)} 
              fill="rgba(255,255,255,0.5)" fontSize="9" textAnchor="middle"
            >
              {hovered.date}
            </text>
            <text 
              x={Math.max(padL + 25, Math.min(hovered.x, W - padR - 25))} 
              y={Math.max(25, hovered.y - 15)} 
              fill={hovered.color} fontSize="11" fontWeight="bold" textAnchor="middle"
            >
              {hovered.val}
            </text>
          </g>"""

if old_tooltip in text:
    text = text.replace(old_tooltip, new_tooltip)
    print("✅ 已缩小悬浮框和字号，并调亮了三根折线的颜色")
else:
    print("WARN: 未找到对应的 Tooltip 代码，可能格式已被修改")

p.write_text(text, encoding="utf-8")