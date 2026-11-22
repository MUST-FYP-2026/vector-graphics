import sys
from pathlib import Path

files = [
    r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-to-svg\page.tsx",
    r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-upscale\page.tsx",
]

old_str = """          {!result ? (
            <div className="grid md:grid-cols-[1fr_300px] gap-6 items-start">"""
new_str = """          {!result ? (
            <div className={file ? 'grid md:grid-cols-[1fr_300px] gap-6 items-start' : ''}>"""

for f in files:
    p = Path(f)
    if not p.exists():
        print(f"FAIL: {p} not found"); sys.exit(1)
    
    raw = p.read_bytes()
    nl = "\r\n" if b"\r\n" in raw else "\n"
    # 把 old_str 里的 \n 统一成实际的换行符
    old_str_nl = old_str.replace("\n", nl)
    new_str_nl = new_str.replace("\n", nl)
    
    text = raw.decode("utf-8")
    if old_str_nl in text:
        text = text.replace(old_str_nl, new_str_nl, 1)
        p.write_bytes(text.encode("utf-8"))
        print(f"OK: 修复 {p.name}")
    else:
        # 兼容可能有空行差异的情况
        import re
        pattern = r"\{!result \? \(\s*<div className=\"grid md:grid-cols-\[1fr_300px\] gap-6 items-start\">"
        if re.search(pattern, text):
            text = re.sub(pattern, lambda m: m.group(0).replace('className="grid md:grid-cols-[1fr_300px] gap-6 items-start"', "className={file ? 'grid md:grid-cols-[1fr_300px] gap-6 items-start' : ''}"), text, count=1)
            p.write_bytes(text.encode("utf-8"))
            print(f"OK (regex): 修复 {p.name}")
        else:
            print(f"WARN: 在 {p.name} 没找到目标字符串，可能已是动态或结构不同")
