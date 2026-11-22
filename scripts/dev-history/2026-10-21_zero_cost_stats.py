import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 彻底清理 Java 后端的颜色提取逻辑 ====================

# 1.1 修改 SvgStatsUtil.java
p_util = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "common" / "util" / "SvgStatsUtil.java"
t_util = p_util.read_text(encoding="utf-8")

# 删掉 COLOR_PATTERN 常量
t_util = re.sub(r"    private static final Pattern COLOR_PATTERN = .*?;\n", "", t_util)
# 删掉 colors 字段
t_util = t_util.replace("        public List<String> colors = new ArrayList<>();\n", "")
t_util = t_util.replace("        public int colorCount;\n", "")
# 删掉颜色统计逻辑
t_util = re.sub(r"        // 3\. 颜色统计.*?\.toList\(\);\n", "", t_util, flags=re.DOTALL)
# 删掉无用 import
t_util = t_util.replace("import java.util.ArrayList;\n", "")
t_util = t_util.replace("import java.util.HashMap;\n", "")
t_util = t_util.replace("import java.util.List;\n", "")
t_util = t_util.replace("import java.util.Map;\n", "")
p_util.write_text(t_util, encoding="utf-8")
print("+ Java: SvgStatsUtil.java 已移除颜色提取的所有正则和哈希表逻辑")

# 1.2 修改 ConversionService.java
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
t_svc = re.sub(r"\s*resp\.setColorCount\(svgStats\.colorCount\);", "", t_svc)
t_svc = re.sub(r"\s*resp\.setColors\(svgStats\.colors\);", "", t_svc)
p_svc.write_text(t_svc, encoding="utf-8")
print("+ Java: ConversionService.java 已移除设置颜色字段的代码")

# 1.3 修改 ConvertResponse.java
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
t_resp = re.sub(r"\s*private int colorCount;", "", t_resp)
t_resp = re.sub(r"\s*private java\.util\.List<String> colors;", "", t_resp)
p_resp.write_text(t_resp, encoding="utf-8")
print("+ Java: ConvertResponse.java 已移除颜色字段")


# ==================== 2. 彻底清理前端 ====================

# 2.1 修改 types/api.ts
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
t_types = re.sub(r"\s*colorCount\?: number;", "", t_types)
t_types = re.sub(r"\s*colors\?: string\[\];", "", t_types)
p_types.write_text(t_types, encoding="utf-8")
print("+ 前端: types/api.ts 已移除颜色字段")

# 2.2 修改 image-info-panel.tsx
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")
# 移除显示颜色数的 InfoRow
t_panel = re.sub(r"\s*<InfoRow label=\{t\.colors\}.*?/>", "", t_panel)
# 移除可能残留的调色盘 UI
t_panel = re.sub(r"\{variant === 'svg' && stats\.colors.*?\n      \)\}", "", t_panel, flags=re.DOTALL)
p_panel.write_text(t_panel, encoding="utf-8")
print("+ 前端: image-info-panel.tsx 已移除颜色数显示和调色盘")
