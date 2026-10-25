from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-to-svg\page.tsx")
text = p.read_text(encoding="utf-8")

old_code = """                onModeChange={(v) => {
                  setMode(v);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}"""

new_code = """                onModeChange={(v) => {
                  setMode(v as ModeKey);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}"""

if old_code in text:
    text = text.replace(old_code, new_code)
    p.write_text(text, encoding="utf-8")
    print("OK: 类型断言修复完成")
else:
    print("WARN: 未找到目标代码，可能已经修复或格式不同")