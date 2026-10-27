from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\my\files\page.tsx")
lines = p.read_text(encoding="utf-8").splitlines()

for i in range(520, 540):
    if i < len(lines):
        print(f"{i+1:4}| {lines[i]}")