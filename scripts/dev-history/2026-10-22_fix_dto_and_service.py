from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 补全 ConvertResponse 的字段 ====================
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
content = """package com.svgplatform.modules.conversion.dto;

import lombok.Data;

@Data
public class ConvertResponse {
    private Long conversionId;
    private Long fileId;
    private String status;
    private String svgUrl;
    private String originalUrl;
    private Integer width;
    private Integer height;
    private String message;
    
    // 新增的统计字段
    private long fileSize;
    private long processTimeMs;
    private int pathCount;
    private int nodeCount;
    private int colorCount;
}
"""
p_resp.write_text(content, encoding="utf-8")
print("+ ConvertResponse.java 已完整重写，包含所有统计字段")

# ==================== 2. 确保 ConversionService 里的调用合法 ====================
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 确保引入了 SvgStatsUtil
if "import com.svgplatform.common.util.SvgStatsUtil;" not in t_svc:
    t_svc = t_svc.replace("import ", "import com.svgplatform.common.util.SvgStatsUtil;\nimport ", 1)

# 为了防止之前误插入到超分里，我们先清理掉所有的统计代码块，然后只在 doConvert 里重新插入
# 1. 清理之前的统计代码
t_svc = re.sub(r"if \(svg != null.*?\n        \}", "", t_svc, flags=re.DOTALL)

# 2. 在 doConvert 的成功返回前重新插入（注意特征：前面有 `resp.setSvgUrl(svgUrl);` 的地方）
old_success = 'resp.setSvgUrl(svgUrl);'
new_success = """if (svg != null) {
            resp.setFileSize(svg.getBytes(java.nio.charset.StandardCharsets.UTF_8).length);
            if (svg.length() < 100 * 1024 * 1024) {
                SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
                resp.setPathCount(svgStats.pathCount);
                resp.setNodeCount(svgStats.nodeCount);
                resp.setColorCount(svgStats.colorCount);
            }
        }
        resp.setSvgUrl(svgUrl);"""

if old_success in t_svc:
    t_svc = t_svc.replace(old_success, new_success, 1)
    print("+ ConversionService: 统计代码已精准插入到 doConvert 中")
else:
    print("WARN: 未找到 resp.setSvgUrl，可能被修改过了")

p_svc.write_text(t_svc, encoding="utf-8")