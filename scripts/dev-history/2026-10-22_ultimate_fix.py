import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端：补齐所有字段与统计逻辑 ====================

# 1.1 ConvertResponse.java
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "fileSize" not in t_resp:
    t_resp = t_resp.replace("private Integer height;", """private Integer height;
    private long fileSize;
    private long processTimeMs;
    private int pathCount;
    private int nodeCount;
    private int colorCount;""")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ ConvertResponse: 字段补齐")

# 1.2 ConversionService.java
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 移除旧的限制代码块，插入最新逻辑
old_stats = r"// 限制 2MB 以下才统计.*?\}\s*"
t_svc = re.sub(old_stats, "", t_svc, flags=re.DOTALL)

# 在 success 状态前强行注入全量计算
if "resp.setFileSize" not in t_svc:
    old_ret = 'resp.setStatus("success");'
    new_ret = """resp.setStatus("success");
        if (svg != null) {
            resp.setFileSize(svg.getBytes(java.nio.charset.StandardCharsets.UTF_8).length);
            if (svg.length() < 100 * 1024 * 1024) {
                SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
                resp.setPathCount(svgStats.pathCount);
                resp.setNodeCount(svgStats.nodeCount);
                resp.setColorCount(svgStats.colorCount);
            }
        }"""
    t_svc = t_svc.replace(old_ret, new_ret, 1)
    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ ConversionService: 已注入 100MB 限制内的全量统计与真实文件大小")


# ==================== 2. 前端：移除阻塞预加载 ====================

pages = [
    base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
]
for p in pages:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")
    # 正则匹配 try { await Promise.all([preloadImage...]) } catch {}
    pattern = r"try \{\s*await Promise\.all\(\[preloadImage.*?\]\);\s*\} catch \(err\) \{ console\.warn\('预加载失败', err\); \}"
    if re.search(pattern, text, flags=re.DOTALL):
        text = re.sub(pattern, "// 已移除阻塞预加载", text, flags=re.DOTALL)
        p.write_text(text, encoding="utf-8")
        print(f"+ {p.name}: 已移除阻塞预加载")

# ==================== 3. 前端：补充类型定义与 UI 渲染 ====================

# 3.1 types/api.ts
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "fileSize?: number" not in t_types:
    t_types = t_types.replace("  message: string;", """  message: string;
  fileSize?: number;
  processTimeMs?: number;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;""")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ types: 字段补齐")

# 3.2 image-info-panel.tsx
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 修复 outSize
t_panel = re.sub(r"const outSize = .*?;", "const outSize = result?.fileSize || outputSize;", t_panel)

# 强行重写 ResultStats 的输出面板部分
old_output_ui = """      <SectionTitle>{t.output}</SectionTitle>
      {loading && (
        <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />
      )}
      <InfoRow
        label={t.dimensions}
        value={outW && outH ? `${outW} × ${outH}` : '—'}
      />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      {variant === 'svg' && result?.pathCount !== undefined && (
        <>
          <InfoRow label={t.colors} value={`${result.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(result.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(result.nodeCount)} />
        </>
      )}"""

new_output_ui = """      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow
        label={t.dimensions}
        value={outW && outH ? `${outW} × ${outH}` : '—'}
      />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
      {variant === 'svg' && result?.pathCount !== undefined && result.pathCount > 0 && (
        <>
          <InfoRow label={t.colors} value={`${result.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(result.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(result.nodeCount)} />
          <InfoRow label="平均节点" value={`${(result.nodeCount / Math.max(1, result.pathCount)).toFixed(1)}`} />
        </>
      )}"""

if old_output_ui in t_panel:
    t_panel = t_panel.replace(old_output_ui, new_output_ui)
    print("+ image-info-panel: 输出参数面板扩充完毕")
else:
    # 兜底匹配，因为可能有些空白字符差异
    t_panel = re.sub(r"<SectionTitle>\{t\.output\}</SectionTitle>.*?<SectionTitle>\{t\.process\}</SectionTitle>", new_output_ui + "\n\n      <SectionTitle>{t.process}</SectionTitle>", t_panel, flags=re.DOTALL)
    print("+ image-info-panel: 使用兜底正则扩充输出参数")

p_panel.write_text(t_panel, encoding="utf-8")
