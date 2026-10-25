import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修改 svg-stats.ts，提取颜色数组 ====================
p_stats = base / "lib" / "utils" / "svg-stats.ts"
t_stats = p_stats.read_text(encoding="utf-8")

# 1.1 更新接口
t_stats = t_stats.replace(
    "  colorCount: number;\n  fileSize: number;\n}",
    "  colorCount: number;\n  fileSize: number;\n  colors: string[];\n}"
)

# 1.2 更新 readSvgStats 的提取逻辑（记录频率，排序，截取前64）
old_read_collect = """  const colorSet = new Set<string>();
  const collect = (v: string | null) => {
    if (!v) return;
    const s = v.trim().toLowerCase();
    if (!s || s === 'none' || s === 'transparent' || s === 'currentcolor') return;
    if (s.startsWith('url(')) return;
    if (s.startsWith('rgba') && s.endsWith(', 0)')) return;
    colorSet.add(s);
  };"""
new_read_collect = """  const colorCounts = new Map<string, number>();
  const collect = (v: string | null) => {
    if (!v) return;
    const s = v.trim().toLowerCase();
    if (!s || s === 'none' || s === 'transparent' || s === 'currentcolor') return;
    if (s.startsWith('url(')) return;
    if (s.startsWith('rgba') && s.endsWith(', 0)')) return;
    colorCounts.set(s, (colorCounts.get(s) || 0) + 1);
  };"""
if old_read_collect in t_stats:
    t_stats = t_stats.replace(old_read_collect, new_read_collect)

old_return = """  return {
    width,
    height,
    pathCount,
    nodeCount,
    colorCount: colorSet.size,
    fileSize: blob.size,
  };"""
new_return = """  const sortedColors = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map((e) => e[0])
    .slice(0, 64);

  return {
    width,
    height,
    pathCount,
    nodeCount,
    colorCount: colorCounts.size,
    fileSize: blob.size,
    colors: sortedColors,
  };"""
if old_return in t_stats:
    t_stats = t_stats.replace(old_return, new_return)

# 1.3 更新 quickSvgStats
old_quick_ret = """export function quickSvgStats(content: string): {
  pathCount: number;
  nodeCount: number;
  colorCount: number;
} {"""
new_quick_ret = """export function quickSvgStats(content: string): {
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  colors: string[];
} {"""
if old_quick_ret in t_stats:
    t_stats = t_stats.replace(old_quick_ret, new_quick_ret)

old_quick_logic = """  const colorSet = new Set<string>();
  const colorRegex = /(?:fill|stroke)\\s*=\\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = colorRegex.exec(content))) {
    const c = m[1].trim().toLowerCase();
    if (!c) continue;
    if (c === 'none' || c === 'transparent' || c === 'currentcolor') continue;
    if (c.startsWith('url(')) continue;
    colorSet.add(c);
  }

  return { pathCount, nodeCount, colorCount: colorSet.size };
}"""
new_quick_logic = """  const colorCounts = new Map<string, number>();
  const colorRegex = /(?:fill|stroke)\\s*=\\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = colorRegex.exec(content))) {
    const c = m[1].trim().toLowerCase();
    if (!c) continue;
    if (c === 'none' || c === 'transparent' || c === 'currentcolor') continue;
    if (c.startsWith('url(')) continue;
    colorCounts.set(c, (colorCounts.get(c) || 0) + 1);
  }

  const sortedColors = Array.from(colorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map((e) => e[0])
    .slice(0, 64);

  return { pathCount, nodeCount, colorCount: colorCounts.size, colors: sortedColors };
}"""
if old_quick_logic in t_stats:
    t_stats = t_stats.replace(old_quick_logic, new_quick_logic)

p_stats.write_text(t_stats, encoding="utf-8")
print("+ svg-stats.ts: 颜色提取逻辑已升级，返回频率前64的色值")


# ==================== 2. 修改 image-info-panel.tsx ====================
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 2.1 扩展本地 SvgStatsLocal 接口
old_local = """interface SvgStatsLocal {
  width: number | null;
  height: number | null;
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  fileSize: number;
}"""
new_local = """interface SvgStatsLocal {
  width: number | null;
  height: number | null;
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  fileSize: number;
  colors: string[];
}"""
if old_local in t_panel:
    t_panel = t_panel.replace(old_local, new_local)

# 2.2 在 SvgInfoPanel 和 ResultStats 中加入调色板 UI
def inject_palette_ui(text, anchor):
    palette_ui = """
      {stats && stats.colors && stats.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{stats.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {stats.colors.map((c, i) => (
              <div 
                key={i} 
                className="w-full pt-[100%] rounded-[3px] border border-white/10 relative group cursor-pointer shadow-sm hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
                title={c}
              >
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/20 transition-colors rounded-[3px]" />
              </div>
            ))}
          </div>
          {stats.colorCount > 64 && <div className="text-[10px] text-white/40 text-right mt-1.5">...还有 {stats.colorCount - 64} 种</div>}
        </div>
      )}
"""
    return text.replace(anchor, palette_ui + "\n" + anchor, 1)

# 为 SvgInfoPanel 加入（插在“输出”设置之前）
anchor_svg_info = "      <SectionTitle>{t.output}</SectionTitle>\n      <InfoRow label={t.scale} value={scaleLabel} icon={<Layers className=\"w-3 h-3\" />} />"
t_panel = inject_palette_ui(t_panel, anchor_svg_info)

# 为 ResultStats 加入（插在“处理”之前）
anchor_res_stats = "      <SectionTitle>{t.process}</SectionTitle>\n      {variant === 'svg' && engine && ("
t_panel = inject_palette_ui(t_panel, anchor_res_stats)

p_panel.write_text(t_panel, encoding="utf-8")
print("+ image-info-panel.tsx: 调色板 UI 注入完成")
