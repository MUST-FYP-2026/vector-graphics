from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 精简 Java 后端统计工具 ====================
p_java = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "common" / "util" / "SvgStatsUtil.java"
t_java = p_java.read_text(encoding="utf-8")

# 把极度耗时的匹配所有标签的 nodeCount 干掉
t_java = t_java.replace('    private static final Pattern NODE_PATTERN = Pattern.compile("<[a-zA-Z][a-zA-Z0-9]*[\\\\s>/]", Pattern.CASE_INSENSITIVE);\n', '')
t_java = t_java.replace("""        // 2. 节点数
        Matcher mNode = NODE_PATTERN.matcher(svgText);
        while (mNode.find()) stats.nodeCount++;
""", "")
t_java = t_java.replace("        public int nodeCount;\n", "")

p_java.write_text(t_java, encoding="utf-8")
print("+ Java: 移除了极度耗时的 nodeCount 正则统计")

# 同时把 Java 端统计限制再缩小，超过 1MB 就不统计了，反正只是展示个数字
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
t_svc = t_svc.replace("svg.length() < 2 * 1024 * 1024", "svg.length() < 1 * 1024 * 1024")
p_svc.write_text(t_svc, encoding="utf-8")
print("+ Java: 统计限制降为 1MB，减小后端正则压力")


# ==================== 2. 精简前端面板 UI ====================
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 删掉输出区冗余的 InfoRow
t_panel = t_panel.replace('<InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : \'—\'} />\n      ', '')
t_panel = t_panel.replace('<InfoRow label="格式" value={variant === \'svg\' ? \'SVG\' : \'PNG\'} />\n      ', '')

# 删掉输出统计里无意义的节点数、像素总量、平均复杂度
t_panel = t_panel.replace('          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />\n', '')
t_panel = t_panel.replace('          <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : \'—\'} />\n', '')
t_panel = t_panel.replace("""          <InfoRow 
            label="平均复杂度" 
            value={`${((stats.nodeCount || 0) / Math.max(1, stats.pathCount || 1)).toFixed(1)} 节点/路径`} 
          />
""", "")

# 删掉输入区冗余的格式和比例（输入大小和输出大小足够了）
t_panel = t_panel.replace('<InfoRow label="比例" value={effectiveInfo ? `${(effectiveInfo.width / effectiveInfo.height).toFixed(2)} : 1` : \'—\'} />\n      ', '')
t_panel = t_panel.replace('<InfoRow label="格式" value={file?.name.split(\'.\').pop()?.toUpperCase() || \'—\'} />\n      ', '')

p_panel.write_text(t_panel, encoding="utf-8")
print("+ 前端: 移除了比例、格式、节点数、像素总量、平均复杂度等无意义/冗余参数")