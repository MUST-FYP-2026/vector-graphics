from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# 1. 修复 ConversionService.java
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 1.1 删掉超分里错误的 processTimeMs
t_svc = t_svc.replace("        resp.setProcessTimeMs(endMs - startMs);\n        resp.setOriginalUrl(fileEntity.getOriginalUrl());", "        resp.setOriginalUrl(fileEntity.getOriginalUrl());")

# 1.2 在 producer.produce 附近强行加上计时
# 先清理之前可能插入的残缺代码
t_svc = t_svc.replace("long startMs = System.currentTimeMillis();\n            svg = producer.produce(imageBytes, originalName, params);\n            long endMs = System.currentTimeMillis();", "svg = producer.produce(imageBytes, originalName, params);")

# 重新精准插入
if "long startMs =" not in t_svc:
    old_produce = "svg = producer.produce(imageBytes, originalName, params);"
    new_produce = """long startMs = System.currentTimeMillis();
            svg = producer.produce(imageBytes, originalName, params);
            long endMs = System.currentTimeMillis();"""
    t_svc = t_svc.replace(old_produce, new_produce)
    
# 为了安全，确保 setProcessTimeMs 是在 doConvert 里
if "resp.setProcessTimeMs(endMs - startMs);" not in t_svc:
    # 如果上面清理掉了，再加回来
    old_status = 'resp.setStatus("success");'
    new_status = 'resp.setStatus("success");\n        resp.setProcessTimeMs(endMs - startMs);'
    # 注意这里只能替换第一个匹配到的，也就是 doConvert 里的
    t_svc = t_svc.replace(old_status, new_status, 1)

p_svc.write_text(t_svc, encoding="utf-8")
print("+ ConversionService 修复完成")

# 2. 给 UpscaleResponse 加上防止误报（其实删了就好，但如果加了，删代码里那行就行）
# 上面脚本 1.1 已经删了，这里不用动 UpscaleResponse
