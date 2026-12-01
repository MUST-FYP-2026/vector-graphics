import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. Java 后端：返回极速基础数据 ====================

# 1.1 修改 ConvertResponse.java 增加耗时字段
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "processTimeMs" not in t_resp:
    t_resp = t_resp.replace("private Integer height;", "private Integer height;\n    private long processTimeMs;")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ ConvertResponse: 增加了 processTimeMs 字段")

# 1.2 修改 ConversionService.java 记录耗时
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")
if "resp.setProcessTimeMs" not in t_svc:
    # 在 doConvert 方法开头加计时
    old_start = "public ConvertResponse doConvert("
    new_start = """public ConvertResponse doConvert("""
    # 找 svg_str 或 producer.produce
    old_produce = "svg = producer.produce(imageBytes, originalName, params);"
    new_produce = """long startMs = System.currentTimeMillis();
            svg = producer.produce(imageBytes, originalName, params);
            long endMs = System.currentTimeMillis();"""
    
    if old_produce in t_svc:
        t_svc = t_svc.replace(old_produce, new_produce)
        # 在 setStatus 后面记录
        old_status = 'resp.setStatus("success");'
        new_status = 'resp.setStatus("success");\n        resp.setProcessTimeMs(endMs - startMs);'
        t_svc = t_svc.replace(old_status, new_status)
        p_svc.write_text(t_svc, encoding="utf-8")
        print("+ ConversionService: 增加了生成耗时统计")

# ==================== 2. 前端面板：纯数字扩充 ====================

p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "processTimeMs" not in t_types:
    t_types = t_types.replace("  message: string;\n}", "  message: string;\n  processTimeMs?: number;\n}")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ types: 补全了 processTimeMs")

p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 加上“生成耗时”和“体积变化”等零开销信息
old_process_ui = """      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />"""

new_process_ui = """      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {result?.processTimeMs !== undefined && (
        <InfoRow label="引擎耗时" value={`${(result.processTimeMs / 1000).toFixed(1)} 秒`} />
      )}"""

if old_process_ui in t_panel:
    t_panel = t_panel.replace(old_process_ui, new_process_ui)
    p_panel.write_text(t_panel, encoding="utf-8")
    print("+ image-info-panel: 增加了“引擎耗时”参数")
