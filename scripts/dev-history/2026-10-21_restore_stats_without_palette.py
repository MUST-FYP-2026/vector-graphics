from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 重写后端统计工具（不提取颜色数组） ====================
p_util = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "common" / "util" / "SvgStatsUtil.java"
util_code = """package com.svgplatform.common.util;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SVG 文本统计工具类。
 * 仅统计数量，不提取具体的颜色数组，极大降低后端正则压力。
 */
public class SvgStatsUtil {

    private static final Pattern PATH_PATTERN = Pattern.compile("<path[\\\\s>]", Pattern.CASE_INSENSITIVE);
    private static final Pattern NODE_PATTERN = Pattern.compile("<[a-zA-Z][a-zA-Z0-9]*[\\\\s>/]", Pattern.CASE_INSENSITIVE);
    private static final Pattern COLOR_PATTERN = Pattern.compile("(?:fill|stroke)\\\\s*=\\\\s*[\\"']([^\\"']+)[\\"']", Pattern.CASE_INSENSITIVE);

    public static class SvgStats {
        public int pathCount;
        public int nodeCount;
        public int colorCount;
    }

    public static SvgStats parse(String svgText) {
        SvgStats stats = new SvgStats();
        if (svgText == null || svgText.isEmpty()) return stats;

        // 1. 路径数
        Matcher mPath = PATH_PATTERN.matcher(svgText);
        while (mPath.find()) stats.pathCount++;

        // 2. 节点数
        Matcher mNode = NODE_PATTERN.matcher(svgText);
        while (mNode.find()) stats.nodeCount++;

        // 3. 颜色数（仅统计去重数量，不保存具体值）
        Set<String> colorSet = new HashSet<>();
        Matcher mColor = COLOR_PATTERN.matcher(svgText);
        while (mColor.find()) {
            String c = mColor.group(1).trim().toLowerCase();
            if (c.isEmpty() || "none".equals(c) || "transparent".equals(c) || "currentcolor".equals(c) || c.startsWith("url(")) {
                continue;
            }
            colorSet.add(c);
        }
        stats.colorCount = colorSet.size();

        return stats;
    }
}
"""
p_util.write_text(util_code, encoding="utf-8")
print("+ Java: SvgStatsUtil 已重写，仅统计数字，不返回数组")

# 更新 DTO
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "pathCount" not in t_resp:
    t_resp = t_resp.replace("private Integer height;", """private Integer height;
    private int pathCount;
    private int nodeCount;
    private int colorCount;""")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ Java: ConvertResponse 已补充统计字段")

# 更新 Service
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
if "SvgStatsUtil.parse" not in t_svc:
    old_ret = 'resp.setStatus("success");'
    new_ret = """resp.setStatus("success");
        if (svg != null && svg.length() < 5 * 1024 * 1024) { // 5MB 以下才统计，防卡死
            SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
            resp.setPathCount(svgStats.pathCount);
            resp.setNodeCount(svgStats.nodeCount);
            resp.setColorCount(svgStats.colorCount);
        }"""
    t_svc = t_svc.replace(old_ret, new_ret)
    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ Java: ConversionService 已恢复统计调用（5MB 限制）")


# ==================== 2. 恢复前端显示 ====================

# 2.1 types/api.ts
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "pathCount?: number" not in t_types:
    t_types = t_types.replace("  message: string;\n}", """  message: string;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
}""")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ 前端: types 接口已补全")

# 2.2 image-info-panel.tsx
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 找到 ResultStats 里的输出区块
old_ui = """      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />"""
new_ui = """      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      
      {variant === 'svg' && result?.pathCount !== undefined && (
        <>
          <InfoRow label={t.colors} value={`${result.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(result.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(result.nodeCount)} />
        </>
      )}"""
if old_ui in t_panel and "result?.pathCount" not in t_panel:
    t_panel = t_panel.replace(old_ui, new_ui)
    p_panel.write_text(t_panel, encoding="utf-8")
    print("+ 前端: 结果面板已恢复路径数、节点数、颜色数")