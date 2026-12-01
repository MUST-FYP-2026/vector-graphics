from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 检查并补齐 Java 后端 ====================

# 1.1 确保 ConvertResponse 有这三个字段
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "pathCount" not in t_resp:
    t_resp = t_resp.replace("private Integer height;", """private Integer height;
    private int pathCount;
    private int nodeCount;
    private int colorCount;""")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ Java: ConvertResponse 补齐了三个字段")

# 1.2 确保 ConversionService 里有赋值逻辑
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
if "resp.setNodeCount" not in t_svc:
    old_block = """resp.setStatus("success");"""
    new_block = """resp.setStatus("success");
        if (svg != null && svg.length() < 5 * 1024 * 1024) {
            SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
            resp.setPathCount(svgStats.pathCount);
            resp.setNodeCount(svgStats.nodeCount);
            resp.setColorCount(svgStats.colorCount);
        }"""
    t_svc = t_svc.replace(old_block, new_block)
    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ Java: ConversionService 补齐了赋值逻辑")

# ==================== 2. 精准恢复前端 ====================

# 2.1 修改 types/api.ts
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "nodeCount?: number" not in t_types:
    t_types = t_types.replace("  message: string;\n}", """  message: string;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
}""")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ 前端: types 补全了字段")

# 2.2 修改 image-info-panel.tsx
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 直接找到显示路径数的那个 InfoRow 后面，强行插入另外两个
search_anchor = '<InfoRow label={t.pathCount} value={String(result.pathCount)} />'
if search_anchor in t_panel:
    # 如果只有这一行，在它前面补颜色数，后面补节点数
    if '<InfoRow label={t.nodeCount}' not in t_panel:
        t_panel = t_panel.replace(search_anchor, 
            '<InfoRow label={t.colors} value={`${result.colorCount} 色`} />\n          ' + 
            search_anchor + '\n          ' + 
            '<InfoRow label={t.nodeCount} value={String(result.nodeCount)} />')
        p_panel.write_text(t_panel, encoding="utf-8")
        print("+ 前端: 已在路径数前后精准插入了颜色数和节点数")
    else:
        print("= 前端: 节点数已存在，无需修改")
else:
    # 如果连路径数都没了（被正则误伤），则在格式那一行强行加
    search_fallback = '<InfoRow label="格式" value={variant === \'svg\' ? \'SVG\' : \'PNG\'} />'
    if search_fallback in t_panel:
        block = '''<InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      {variant === 'svg' && result?.pathCount !== undefined && (
        <>
          <InfoRow label={t.colors} value={`${result.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(result.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(result.nodeCount)} />
        </>
      )}'''
        t_panel = t_panel.replace(search_fallback, block)
        p_panel.write_text(t_panel, encoding="utf-8")
        print("+ 前端: 在格式下方重新注入了完整的三个统计字段")
    else:
        print("WARN: 未找到前端注入点")