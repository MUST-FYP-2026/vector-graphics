from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修复 svg-stats.ts 的 SvgStats 接口 ====================
p_stats = base / "lib" / "utils" / "svg-stats.ts"
t_stats = p_stats.read_text(encoding="utf-8")

# 直接找 fileSize: number; 插入 colors
if "colors: string[];" not in t_stats.split("export async function")[0]:
    t_stats = t_stats.replace(
        "  fileSize: number;",
        "  fileSize: number;\n  /** 出现频率最高的前 64 种颜色（十六进制或 rgb 字符串） */\n  colors: string[];"
    )
    p_stats.write_text(t_stats, encoding="utf-8")
    print("+ svg-stats.ts: SvgStats 接口已补全 colors")


# ==================== 2. 修复 image-info-panel.tsx ====================
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 修复 ResultStats 里的错误前置判断
bad_cond = "{stats && svgStats.colors && svgStats.colors.length > 0 && ("
good_cond = "{svgStats && svgStats.colors && svgStats.colors.length > 0 && ("

if bad_cond in t_panel:
    t_panel = t_panel.replace(bad_cond, good_cond)
    p_panel.write_text(t_panel, encoding="utf-8")
    print("+ image-info-panel.tsx: 修复了 stats 未定义和 svgStats 判空逻辑")
else:
    print("WARN: 没找到错误的条件判断代码")
