from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
lines = p.read_text(encoding="utf-8").splitlines()

# 替换 527 到 529 行的死代码
new_lines = []
for i, line in enumerate(lines):
    if i == 526: # 即原来的 527 行 (索引从 0 开始)
        new_lines.append('          <div')
        new_lines.append('            className="grid gap-5"')
        new_lines.append('            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))` }}')
        new_lines.append('          >')
        continue
    if i in (527, 528): # 跳过原来的 528 和 529 行
        continue
    new_lines.append(line)

p.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
print("✅ 已成功将滑块与网格列数重新绑定！")