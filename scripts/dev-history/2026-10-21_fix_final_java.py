from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\conversion\service\ConversionService.java")
lines = p.read_text(encoding="utf-8").splitlines()

# 找到残留统计代码的起始位置（L164 附近）
start_idx = -1
end_idx = -1

for i, line in enumerate(lines):
    if "// 服务端极速统计" in line:
        start_idx = i
    elif start_idx != -1 and "}" in line and "SvgStatsUtil" in lines[i-1]:
        end_idx = i
        break

if start_idx != -1 and end_idx != -1:
    # 删除残留的这几行
    del lines[start_idx:end_idx+1]
    p.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"OK: 成功删除了 L{start_idx+1} 到 L{end_idx+1} 的残留代码")
else:
    print("WARN: 没找到对应的代码块，请手动检查")