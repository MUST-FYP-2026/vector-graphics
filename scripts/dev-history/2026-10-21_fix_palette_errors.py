from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修复 svg-stats.ts 的 SvgStats 接口 ====================
p_stats = base / "lib" / "utils" / "svg-stats.ts"
t_stats = p_stats.read_text(encoding="utf-8")

# 确保接口里有 colors
if "colors: string[];" not in t_stats:
    # 匹配 colorCount: number;\n  后面跟任何空白再跟 fileSize
    t_stats = re.sub(r"(colorCount:\s*number;)\s*(fileSize:\s*number;)", r"\1\n  colors: string[];\n  \2", t_stats)
    p_stats.write_text(t_stats, encoding="utf-8")
    print("+ svg-stats.ts: SvgStats 接口已补全 colors")

# ==================== 2. 修复 image-info-panel.tsx 中的错误引用 ====================
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 找到 ResultStats 里面的调色板代码（它在 {t.process} 前面）
# ResultStats 里没有 `stats`，只有 `svgStats`
old_palette = """      {stats && stats.colors && stats.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{stats.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {stats.colors.map((c, i) => ("""

new_palette = """      {svgStats && svgStats.colors && svgStats.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{svgStats.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {svgStats.colors.map((c, i) => ("""
            
# 这里要把原本在 ResultStats 里的那段替换掉。
# 但我们有两个地方，一个是 SvgInfoPanel（用 stats），一个是 ResultStats（用 svgStats）。
# 我们利用上下文来精准替换。ResultStats 的调色板后面跟着 <SectionTitle>{t.process}</SectionTitle>
# 而 SvgInfoPanel 后面跟着 <SectionTitle>{t.output}</SectionTitle>

# 提取 ResultStats 中的错误代码块
# 匹配从 {stats && stats.colors 到 {t.process}
pattern_resultstats = re.compile(r"(\{stats && stats\.colors.*?)(<SectionTitle>\{t\.process\})", re.DOTALL)
match = pattern_resultstats.search(t_panel)

if match:
    block = match.group(1)
    fixed_block = block.replace("stats.", "svgStats.")
    t_panel = t_panel.replace(block + match.group(2), fixed_block + match.group(2))
    print("+ image-info-panel.tsx: ResultStats 里的 stats 变量已更正为 svgStats")
else:
    print("WARN: 未找到 ResultStats 里的错误调色板代码块")

p_panel.write_text(t_panel, encoding="utf-8")
