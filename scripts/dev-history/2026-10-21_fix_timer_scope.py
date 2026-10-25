from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\conversion\service\ConversionService.java")
lines = p.read_text(encoding="utf-8").splitlines()

new_lines = []
for i, line in enumerate(lines):
    # 把 String svg; 替换成包含计时的声明
    if line.strip() == "String svg;":
        new_lines.append("        String svg;")
        new_lines.append("        long startMs = 0;")
        new_lines.append("        long endMs = 0;")
    # 删掉 try 里面的 long startMs = ...
    elif "long startMs = System.currentTimeMillis();" in line:
        new_lines.append("            startMs = System.currentTimeMillis();")
    # 删掉 try 里面的 long endMs = ...
    elif "long endMs = System.currentTimeMillis();" in line:
        new_lines.append("            endMs = System.currentTimeMillis();")
    else:
        new_lines.append(line)

p.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
print("OK: startMs 和 endMs 的作用域已修复")