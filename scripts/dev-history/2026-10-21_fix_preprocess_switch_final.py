from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
text = p.read_text(encoding="utf-8")

old_code = """        # 执行预处理（直接传入颜色精度）
        cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
        
        # 将 OpenCV 图像转回 PIL 格式 (BGR -> RGB)
        img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ==============================="""

new_code = """        # 执行预处理（根据前端开关决定是否启用）
        if getattr(options, 'use_preprocess', False):
            print("[Vectorizer] 预处理已触发！正在执行双边滤波和 K-Means...", flush=True)
            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            
            # 将 OpenCV 图像转回 PIL 格式 (BGR -> RGB)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
            
            # 保存一张中间图到当前目录方便对比
            img.save("debug_preprocessed.png")
            print("[Vectorizer] 已保存预处理中间图 debug_preprocessed.png", flush=True)
        else:
            print("[Vectorizer] 未开启预处理，直接走原生 VTracer。", flush=True)
        # ==============================="""

if old_code in text:
    text = text.replace(old_code, new_code)
    p.write_text(text, encoding="utf-8")
    print("OK: 开关判断和调试日志已成功注入")
else:
    print("FAIL: 依然没匹配到代码，请检查第 45-50 行")