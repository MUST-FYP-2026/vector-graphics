from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
lines = p.read_text(encoding="utf-8").splitlines()

# 找到要替换的区间
start_idx = -1
end_idx = -1

for i, line in enumerate(lines):
    if "# 执行预处理（直接传入颜色精度）" in line:
        start_idx = i
    elif start_idx != -1 and "# ===============================" in line:
        end_idx = i
        break

if start_idx == -1 or end_idx == -1:
    print("FAIL: 未找到目标区间，请检查")
    exit(1)

# 替换为新代码（注意 Python 的缩进）
new_block = [
    "        # 执行预处理（根据前端开关决定是否启用）",
    "        if getattr(options, 'use_preprocess', False):",
    "            print(\"[Vectorizer] 预处理已触发！正在执行双边滤波和 K-Means...\", flush=True)",
    "            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)",
    "            ",
    "            # 将 OpenCV 图像转回 PIL 格式 (BGR -> RGB)",
    "            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))",
    "            ",
    "            # 保存一张中间图到当前目录方便对比",
    "            img.save(\"debug_preprocessed.png\")",
    "            print(\"[Vectorizer] 已保存预处理中间图 debug_preprocessed.png\", flush=True)",
    "        else:",
    "            print(\"[Vectorizer] 未开启预处理，直接走原生 VTracer。\", flush=True)",
    "        # ==============================="
]

lines[start_idx:end_idx+1] = new_block
p.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"OK: 成功替换了 L{start_idx+1} 到 L{end_idx+1}")