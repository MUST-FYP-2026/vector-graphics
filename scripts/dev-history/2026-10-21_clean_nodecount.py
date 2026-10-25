from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform")

# 1. 从 ConversionService 移除 setNodeCount
p_svc = base / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
if "resp.setNodeCount(svgStats.nodeCount);" in t_svc:
    t_svc = t_svc.replace("            resp.setNodeCount(svgStats.nodeCount);\n", "")
    p_svc.write_text(t_svc, encoding="utf-8")
    print("+ ConversionService.java: 移除了 setNodeCount 调用")

# 2. 从 ConvertResponse 移除 nodeCount 字段
p_resp = base / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "private int nodeCount;" in t_resp:
    t_resp = t_resp.replace("    private int nodeCount;\n", "")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ ConvertResponse.java: 移除了 nodeCount 字段")