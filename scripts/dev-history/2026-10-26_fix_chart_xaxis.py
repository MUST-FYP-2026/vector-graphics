from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\stats-banner.tsx")
text = p.read_text(encoding="utf-8")

# 1. 修复 X 轴文字截取逻辑，并补上 X 轴底线
old_x_axis = """        {/* X 轴标签 */}
        {dataConvert.map((d: any, i: number) => (
          <text key={i} x={getX(i, dataConvert.length)} y={H - 10} fill="rgba(255,255,255,0.4)" fontSize="10" textAnchor="middle">
            {mode === 'day' ? d.date.slice(5) : d.date}
          </text>
        ))}"""

new_x_axis = """        {/* X 轴底线 */}
        <line x1={padL} y1={padT + h} x2={W - padR} y2={padT + h} stroke="rgba(255,255,255,0.1)" />

        {/* X 轴标签 */}
        {dataConvert.map((d: any, i: number) => (
          <text key={i} x={getX(i, dataConvert.length)} y={H - 8} fill="rgba(255,255,255,0.5)" fontSize="10" textAnchor="middle">
            {d.date}
          </text>
        ))}"""

if old_x_axis in text:
    text = text.replace(old_x_axis, new_x_axis)
    print("✅ 已修复 X 轴文字为空的问题，并加上了 X 轴底线")
else:
    print("WARN: 未匹配到 X 轴代码")

# 2. 增加底部留白，防止文字贴底 (padB 从 30 改为 40)
if "const padL = 30, padR = 20, padT = 20, padB = 30;" in text:
    text = text.replace("const padL = 30, padR = 20, padT = 20, padB = 30;", "const padL = 30, padR = 20, padT = 20, padB = 40;")
    print("✅ 已增加底部留白，X 轴文字不会被裁切")

# 3. 如果上面是因为不确定代码到底叫啥没匹配上，用正则兜底替换
if "d.date.slice(5)" in text:
    text = text.replace("d.date.slice(5)", "d.date")
    print("✅ 已兜底修复 d.date.slice(5)")

p.write_text(text, encoding="utf-8")