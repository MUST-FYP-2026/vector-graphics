from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端：传回真实大小，放宽统计限制 ====================

# 1.1 修改 ConvertResponse.java 增加 fileSize 字段
p_resp = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "dto" / "ConvertResponse.java"
t_resp = p_resp.read_text(encoding="utf-8")
if "fileSize" not in t_resp:
    t_resp = t_resp.replace("private Integer height;", "private Integer height;\n    private long fileSize;")
    p_resp.write_text(t_resp, encoding="utf-8")
    print("+ ConvertResponse: 增加了 fileSize 字段")

# 1.2 修改 ConversionService.java
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "conversion" / "service" / "ConversionService.java"
t_svc = p_svc.read_text(encoding="utf-8")

# 把统计限制从 2MB 放宽到 50MB，并加上文件大小赋值
old_block = """        // 限制 2MB 以下才统计，大图直接放弃以防卡顿
        if (svg != null && svg.length() < 2 * 1024 * 1024) {"""
new_block = """        // 放宽到 50MB 限制
        if (svg != null) {
            resp.setFileSize(svg.getBytes(java.nio.charset.StandardCharsets.UTF_8).length);
        }
        if (svg != null && svg.length() < 50 * 1024 * 1024) {"""
t_svc = t_svc.replace(old_block, new_block)
p_svc.write_text(t_svc, encoding="utf-8")
print("+ ConversionService: 增加了文件大小回传，并将统计限制放宽到 50MB")


# ==================== 2. 前端：接收大小，恢复展示 ====================

# 2.1 types/api.ts
p_types = base / "frontend" / "src" / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "fileSize?: number" not in t_types:
    t_types = t_types.replace("  message: string;", "  message: string;\n  fileSize?: number;")
    p_types.write_text(t_types, encoding="utf-8")
    print("+ 前端: types 补全了 fileSize")

# 2.2 image-info-panel.tsx
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 覆盖掉之前的输出大小逻辑
t_panel = t_panel.replace("const outSize = outputSize;", "const outSize = result?.fileSize || outputSize;")
# 防止 useEffect 覆盖状态
t_panel = t_panel.replace("setOutputSize(null); // 禁用前端获取大小，防止跨域 403", "setOutputSize(null);")
# 确保体积变化计算使用正确的值
t_panel = t_panel.replace("const outSize =\n    variant === 'svg' ? (svgStats?.fileSize ?? null) : bitmapSize;", "const outSize = result?.fileSize || outputSize;")

p_panel.write_text(t_panel, encoding="utf-8")
print("+ image-info-panel: 修复了大小显示逻辑")
