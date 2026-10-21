package com.svgplatform.common.util;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SVG 文本统计工具。
 * 用于在服务端快速计算路径数、节点数和颜色数，避免前端解析大文件卡死。
 */
public class SvgStatsUtil {

    private static final Pattern PATH_PATTERN = Pattern.compile("<path[\\s>]", Pattern.CASE_INSENSITIVE);
    private static final Pattern NODE_PATTERN = Pattern.compile("<[a-zA-Z][a-zA-Z0-9]*[\\s>/]", Pattern.CASE_INSENSITIVE);
    private static final Pattern COLOR_PATTERN = Pattern.compile("(?:fill|stroke)\\s*=\\s*[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE);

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
