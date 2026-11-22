from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 重建 SvgStatsUtil.java ====================
util_dir = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "common" / "util"
util_dir.mkdir(parents=True, exist_ok=True)
p_util = util_dir / "SvgStatsUtil.java"

util_code = """package com.svgplatform.common.util;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SVG 文本统计工具。
 * 用于在服务端快速计算路径数、节点数和颜色数，避免前端解析大文件卡死。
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

        Matcher mPath = PATH_PATTERN.matcher(svgText);
        while (mPath.find()) stats.pathCount++;

        Matcher mNode = NODE_PATTERN.matcher(svgText);
        while (mNode.find()) stats.nodeCount++;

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
print("+ 重新创建了 SvgStatsUtil.java")

# ==================== 2. 确保 ConversionService 引入工具类 ====================
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")

import_str = "import com.svgplatform.common.util.SvgStatsUtil;"
if import_str not in t_svc:
    # 插在 package 或第一个 import 之后
    lines = t_svc.splitlines()
    for i, line in enumerate(lines):
        if line.startswith("import "):
            lines.insert(i, import_str)
            break
    t_svc = "\n".join(lines)
    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ ConversionService.java 补全了 SvgStatsUtil 的 import")
else:
    print("= ConversionService.java 已有 import")
