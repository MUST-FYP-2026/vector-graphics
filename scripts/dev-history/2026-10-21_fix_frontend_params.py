from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-to-svg\page.tsx")
text = p.read_text(encoding="utf-8")

old_line = "          : await convertImage(file, MODES[mode].params, controller.signal);"
new_line = "          : await convertImage(file, { ...(isCustomMode ? customParams : MODES[mode].params), use_preprocess: usePreprocess }, controller.signal);"

if old_line in text:
    text = text.replace(old_line, new_line)
    p.write_text(text, encoding="utf-8")
    print("OK: page.tsx 已修复，现在会把自定义参数和预处理开关发给后端了")
else:
    print("WARN: 没找到目标代码行，请检查 L389 附近")