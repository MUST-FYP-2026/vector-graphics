from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform")

# ==================== 1. 创建 SvgStatsUtil.java ====================
util_dir = base / "common" / "util"
util_dir.mkdir(parents=True, exist_ok=True)
p_util = util_dir / "SvgStatsUtil.java"

util_code = """package com.svgplatform.common.util;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SVG 文本统计工具类。
 * 在服务端直接通过正则提取路径数、节点数和颜色列表，避免前端解析大文件导致主线程卡死。
 */
public class SvgStatsUtil {

    private static final Pattern PATH_PATTERN = Pattern.compile("<path[\\\\s>]", Pattern.CASE_INSENSITIVE);
    private static final Pattern NODE_PATTERN = Pattern.compile("<[a-zA-Z][a-zA-Z0-9]*[\\\\s>/]", Pattern.CASE_INSENSITIVE);
    private static final Pattern COLOR_PATTERN = Pattern.compile("(?:fill|stroke)\\\\s*=\\\\s*[\\"']([^\\"']+)[\\"']", Pattern.CASE_INSENSITIVE);

    public static class SvgStats {
        public int pathCount;
        public int nodeCount;
        public int colorCount;
        public List<String> colors = new ArrayList<>();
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

        // 3. 颜色统计
        Map<String, Integer> colorMap = new HashMap<>();
        Matcher mColor = COLOR_PATTERN.matcher(svgText);
        while (mColor.find()) {
            String c = mColor.group(1).trim().toLowerCase();
            if (c.isEmpty() || "none".equals(c) || "transparent".equals(c) || "currentcolor".equals(c) || c.startsWith("url(")) {
                continue;
            }
            colorMap.put(c, colorMap.getOrDefault(c, 0) + 1);
        }

        stats.colorCount = colorMap.size();

        // 4. 取出现频率最高的前 64 种颜色
        stats.colors = colorMap.entrySet().stream()
                .sorted((a, b) -> b.getValue() - a.getValue())
                .limit(64)
                .map(Map.Entry::getKey)
                .toList();

        return stats;
    }
}
"""
p_util.write_text(util_code, encoding="utf-8")
print("+ 新建 SvgStatsUtil.java")


# ==================== 2. 修改 ConvertResponse.java ====================
p_resp = base / "modules" / "conversion" / "dto" / "ConvertResponse.java"
if p_resp.exists():
    t = p_resp.read_text(encoding="utf-8")
    if "pathCount" not in t:
        t = t.replace("private Integer height;", """private Integer height;
    private int pathCount;
    private int nodeCount;
    private int colorCount;
    private java.util.List<String> colors;""")
        p_resp.write_text(t, encoding="utf-8")
        print("+ ConvertResponse.java: 新增统计字段")


# ==================== 3. 修改 ConversionService.java ====================
p_svc = base / "modules" / "conversion" / "service" / "ConversionService.java"
if p_svc.exists():
    t = p_svc.read_text(encoding="utf-8")
    # 引入工具类
    if "import com.svgplatform.common.util.SvgStatsUtil;" not in t:
        t = t.replace("import ", "import com.svgplatform.common.util.SvgStatsUtil;\nimport ", 1)
    
    # 找到设置 resp 的地方（通常在 doConvert 末尾，return resp 之前）
    if "SvgStatsUtil.parse" not in t:
        # 因为 doConvert 里可能有多个 resp 返回，我们需要在最后的 return 之前塞进去
        # 这里找一个特征字符串
        old_ret = "resp.setStatus(\"success\");"
        new_ret = """resp.setStatus("success");
        // 服务端极速统计，甩锅给前端解析会导致卡死
        if (svg != null) {
            SvgStatsUtil.SvgStats svgStats = SvgStatsUtil.parse(svg);
            resp.setPathCount(svgStats.pathCount);
            resp.setNodeCount(svgStats.nodeCount);
            resp.setColorCount(svgStats.colorCount);
            resp.setColors(svgStats.colors);
        }"""
        if old_ret in t:
            t = t.replace(old_ret, new_ret)
            p_svc.write_text(t, encoding="utf-8")
            print("+ ConversionService.java: 加入服务端统计逻辑")
        else:
            print("WARN: 没找到 setStatus(\"success\") 的位置")
