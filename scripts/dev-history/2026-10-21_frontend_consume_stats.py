from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 1. 修改 types/api.ts
p_types = base / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "pathCount?: number" not in t_types:
    # 在 ConvertResponse 接口里加字段
    t_types = t_types.replace("""export interface ConvertResponse {
  conversionId: number;
  fileId: number;
  status: string;
  svgUrl: string | null;
  originalUrl: string | null;
  width: number | null;
  height: number | null;
  message: string;
}""", """export interface ConvertResponse {
  conversionId: number;
  fileId: number;
  status: string;
  svgUrl: string | null;
  originalUrl: string | null;
  width: number | null;
  height: number | null;
  message: string;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
  colors?: string[];
}""")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ types/api.ts: 补充统计字段")

# 2. 修改 image-info-panel.tsx
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 2.1 移除之前留下的 useEffect 垃圾代码，直接使用 result 里的数据
# 先把之前为了防卡死弄空的 useEffect 完全删掉
t_panel = re.sub(r"  // SVG 分支：fetch 文本 \+ 解析.*?\}, \[variant, outputUrl\]\);\n", "", t_panel, flags=re.DOTALL)
t_panel = re.sub(r"  useEffect\(\(\) => \{\n    // 暂时禁用前端去 fetch 和解析 SVG 文件.*?\}, \[variant, outputUrl\]\);\n", "", t_panel, flags=re.DOTALL)

# 2.2 修改 ResultStats 里的 svgStats 引用逻辑，直接使用 props.result 里的字段
old_out_stats = """      {variant === 'svg' && svgStats && (
        <>
          <InfoRow label={t.colors} value={`${svgStats.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(svgStats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(svgStats.nodeCount)} />
          <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
          <InfoRow 
            label="平均复杂度" 
            value={`${(svgStats.nodeCount / Math.max(1, svgStats.pathCount)).toFixed(1)} 节点/路径`} 
          />
          <InfoRow 
            label="路径密度" 
            value={outW && outH ? `${(svgStats.pathCount / ((outW * outH) / 1000000)).toFixed(1)} 路径/Mpx` : '—'} 
          />
        </>
      )}"""
new_out_stats = """      {variant === 'svg' && result?.pathCount !== undefined && (
        <>
          <InfoRow label={t.colors} value={`${result.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(result.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(result.nodeCount)} />
          <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
          <InfoRow 
            label="平均复杂度" 
            value={`${((result.nodeCount || 0) / Math.max(1, result.pathCount || 1)).toFixed(1)} 节点/路径`} 
          />
          <InfoRow 
            label="路径密度" 
            value={outW && outH ? `${((result.pathCount || 0) / ((outW * outH) / 1000000)).toFixed(1)} 路径/Mpx` : '—'} 
          />
        </>
      )}"""
if old_out_stats in t_panel:
    t_panel = t_panel.replace(old_out_stats, new_out_stats)
    print("+ ResultStats: 统计参数直接读取 result，移除前端 fetch")

# 2.3 把调色盘 UI 加回来（用 result.colors）
# 插在“处理”之前
palette_ui = """      {variant === 'svg' && result?.colors && result.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{result.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {result.colors.map((c, i) => (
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
        </div>
      )}

      <SectionTitle>{t.process}</SectionTitle>"""
if "result?.colors && result.colors.length" not in t_panel:
    t_panel = t_panel.replace("      <SectionTitle>{t.process}</SectionTitle>", palette_ui)
    print("+ ResultStats: 基于 result.colors 恢复调色盘 UI")


# 清理废弃的接口定义和状态
t_panel = t_panel.replace("""interface SvgStatsLocal {
  width: number | null;
  height: number | null;
  pathCount: number;
  nodeCount: number;
  colorCount: number;
  fileSize: number;
  colors: string[];
}""", "")
# 清理无用变量
t_panel = t_panel.replace("  const [svgStats, setSvgStats] = useState<SvgStatsLocal | null>(null);\n", "")

p_panel.write_text(t_panel, encoding="utf-8")
print("+ image-info-panel.tsx: 清理旧的解析状态和代码")
