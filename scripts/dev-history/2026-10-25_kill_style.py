from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
lines = p.read_text(encoding="utf-8").splitlines()

new_lines = []
skip_next = False

for i, line in enumerate(lines):
    # 找到包含 gridTemplateColumns 的那一行
    if "gridTemplateColumns" in line:
        print(f"找到幽灵样式在 L{i+1}: {line.strip()}")
        # 把这一整行删掉，同时如果上一行（或者本行）有 style={... 也要清理
        # 因为一般写法是：
        # style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))` }}
        # 所以如果本行有 style=，说明是第一行或者单行；如果上一行有 style=，需要把上一行的 style 也去掉
        if "style=" in line:
            continue # 直接跳过这一行（如果这行包含了完整的 style）
        else:
            # 如果这只是样式内容的一部分，可能上一行有 style={{
            if new_lines and "style=" in new_lines[-1]:
                # 删掉上一行的 style 部分
                new_lines[-1] = new_lines[-1].split("style=")[0].strip() + ">"
            continue
            
    # 同时清理可能裸露的结束大括号
    if line.strip() == "}" or line.strip() == "}}":
        if new_lines and "style" in new_lines[-1]:
            continue

    new_lines.append(line)

# 找到目标 div，强制加上 grid-cols-5 (防止之前的替换失败)
for i, line in enumerate(new_lines):
    if 'className="grid gap-5"' in line:
        new_lines[i] = line.replace('className="grid gap-5"', 'className="grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-5"')
        print("✅ 已确保网格类名包含 grid-cols-5")
        break

p.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
print("✅ 清理完成！")