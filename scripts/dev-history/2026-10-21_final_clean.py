from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 清理 Java 后端（彻底切掉相关字段和逻辑） ====================

# 1.1 直接删除统计工具类（不再需要）
p_util = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "common" / "util" / "SvgStatsUtil.java"
if p_util.exists():
    p_util.unlink()
    print("- 已删除 SvgStatsUtil.java")

# 1.2 清理 ConvertResponse.java
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
t_resp = re.sub(r"\s*private int pathCount;", "", t_resp)
t_resp = re.sub(r"\s*private int nodeCount;", "", t_resp)
t_resp = re.sub(r"\s*private int colorCount;", "", t_resp)
t_resp = re.sub(r"\s*private java\.util\.List<String> colors;", "", t_resp)
p_resp.write_text(t_resp, encoding="utf-8")
print("- ConvertResponse.java: 移除了无用字段")

# 1.3 清理 UpscaleResponse.java
p_up_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "UpscaleResponse.java"
t_up_resp = p_up_resp.read_text(encoding="utf-8")
t_up_resp = re.sub(r"\s*private int pathCount;", "", t_up_resp)
t_up_resp = re.sub(r"\s*private int nodeCount;", "", t_up_resp)
t_up_resp = re.sub(r"\s*private int colorCount;", "", t_up_resp)
t_up_resp = re.sub(r"\s*private java\.util\.List<String> colors;", "", t_up_resp)
p_up_resp.write_text(t_up_resp, encoding="utf-8")
print("- UpscaleResponse.java: 移除了无用字段")

# 1.4 清理 ConversionService.java
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
# 删掉 import
t_svc = t_svc.replace("import com.svgplatform.common.util.SvgStatsUtil;\n", "")

# 删掉 doConvert 里的统计块
pattern_do = r"\s*if \(svg != null && svg\.length\(\) < 5 \* 1024 \* 1024\) \{.*?resp\.setColorCount\(svgStats\.colorCount\);\s*\}"
t_svc = re.sub(pattern_do, "", t_svc, flags=re.DOTALL)

# 删掉之前误插到 Upscale 里的报错块
pattern_up = r"\s*// 服务端极速统计，甩锅给前端解析会导致卡死\s*if \(svg != null\) \{.*?resp\.setColorCount\(svgStats\.colorCount\);\s*\}"
t_svc = re.sub(pattern_up, "", t_svc, flags=re.DOTALL)

# 兜底删除所有相关 setter
t_svc = re.sub(r"\s*resp\.setPathCount\(.*?\);", "", t_svc)
t_svc = re.sub(r"\s*resp\.setNodeCount\(.*?\);", "", t_svc)
t_svc = re.sub(r"\s*resp\.setColorCount\(.*?\);", "", t_svc)
t_svc = re.sub(r"\s*resp\.setColors\(.*?\);", "", t_svc)

p_svc.write_text(t_svc, encoding="utf-8")
print("- ConversionService.java: 彻底移除了所有统计逻辑代码")


# ==================== 2. 清理前端 ====================

# 2.1 types/api.ts
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
t_types = re.sub(r"\s*pathCount\?: number;", "", t_types)
t_types = re.sub(r"\s*nodeCount\?: number;", "", t_types)
t_types = re.sub(r"\s*colorCount\?: number;", "", t_types)
t_types = re.sub(r"\s*colors\?: string\[\];", "", t_types)
p_types.write_text(t_types, encoding="utf-8")
print("- types/api.ts: 清理完毕")

# 2.2 image-info-panel.tsx
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 删掉路径/节点/颜色数，以及调色板
# 找到渲染块的开头（通常是 {variant === 'svg' && result...）
t_panel = re.sub(r"\{variant === 'svg' && result\?\.pathCount !== undefined && \(.*?\}\)\}", "", t_panel, flags=re.DOTALL)
t_panel = re.sub(r"\{variant === 'svg' && result\?\.colors && result\.colors\.length > 0 && \(.*?\}\)\}", "", t_panel, flags=re.DOTALL)
# 如果之前只剩路径数，也暴力匹配删除
t_panel = re.sub(r"<InfoRow label=\{t\.pathCount\}.*?/>", "", t_panel)
t_panel = re.sub(r"<InfoRow label=\{t\.nodeCount\}.*?/>", "", t_panel)
t_panel = re.sub(r"<InfoRow label=\{t\.colors\}.*?/>", "", t_panel)

p_panel.write_text(t_panel, encoding="utf-8")
print("- image-info-panel.tsx: 清理了多余显示行")