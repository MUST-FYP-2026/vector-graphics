from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 修复 SVG 转 PNG 吸顶 ====================
p_png = base / "frontend" / "src" / "components" / "svg-to-png-panel.tsx"
t_png = p_png.read_text(encoding="utf-8")

# 把两处 shrink-0 改成带 sticky 的
t_png = t_png.replace(
    '<div className="w-full lg:w-[300px] shrink-0">',
    '<div className="w-full lg:w-[300px] shrink-0 lg:sticky lg:top-24">'
)
p_png.write_text(t_png, encoding="utf-8")
print("+ svg-to-png-panel.tsx: 修复了右侧面板吸顶")

# ==================== 2. 后端：给 AI 增强增加统计字段 ====================

# 2.1 修改 UpscaleResponse.java
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "UpscaleResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "fileSize" not in t_resp:
    t_resp = t_resp.replace("private Integer height;", "private Integer height;\n    private long fileSize;\n    private long processTimeMs;")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ UpscaleResponse.java: 补全了 fileSize 和 processTimeMs 字段")

# 2.2 修改 ConversionService.java 里的 upscale 方法
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 增加计时器
old_call = """        byte[] upscaledBytes;
        try {
            sseService.send(taskId, "progress", "{\\"percent\\":30,\\"stage\\":\\"upscaling\\"}");
            upscaledBytes = esrganClient.upscale(imageBytes, originalName, model);"""
new_call = """        byte[] upscaledBytes;
        long upscaleStartMs = System.currentTimeMillis();
        long upscaleEndMs = 0;
        try {
            sseService.send(taskId, "progress", "{\\"percent\\":30,\\"stage\\":\\"upscaling\\"}");
            upscaledBytes = esrganClient.upscale(imageBytes, originalName, model);
            upscaleEndMs = System.currentTimeMillis();"""

if old_call in t_svc:
    t_svc = t_svc.replace(old_call, new_call)
    print("+ ConversionService.java: 增加了超分计时器")
else:
    print("WARN: 未匹配到 upscale 的调用代码")

# 增加赋值逻辑
old_resp = """        UpscaleResponse resp = new UpscaleResponse();
        resp.setFileId(fileEntity.getId());
        resp.setStatus("success");"""
new_resp = """        UpscaleResponse resp = new UpscaleResponse();
        resp.setFileId(fileEntity.getId());
        resp.setStatus("success");
        resp.setProcessTimeMs(upscaleEndMs - upscaleStartMs);
        resp.setFileSize(upscaledBytes.length);"""

if old_resp in t_svc:
    t_svc = t_svc.replace(old_resp, new_resp)
    print("+ ConversionService.java: 增加了统计赋值")
else:
    print("WARN: 未匹配到 UpscaleResponse 的组装代码")

p_svc.write_text(t_svc, encoding="utf-8")

# ==================== 3. 前端：确保类型定义没问题 ====================
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "UpscaleResponse" in t_types and "fileSize?: number" not in t_types:
    # 找到 UpscaleResponse 接口并在里面加字段
    t_types = re.sub(
        r"(export interface UpscaleResponse \{.*?)(\})",
        r"\1  fileSize?: number;\n  processTimeMs?: number;\n\2",
        t_types, count=1, flags=re.DOTALL
    )
    p_types.write_text(t_types, encoding="utf-8")
    print("+ types/api.ts: UpscaleResponse 补全了类型")
