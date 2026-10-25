import re
from pathlib import Path

target = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
text = target.read_text(encoding="utf-8")

# 引入依赖和预处理模块
if "import numpy as np" not in text:
    text = text.replace("from PIL import Image, ImageEnhance", "from PIL import Image, ImageEnhance\nimport numpy as np\nfrom app.services.preprocessor import preprocess_image")

# 在 vtracer 调用前插入预处理
# 定位到 buf = io.BytesIO() 这一行
old_buf = """        # 饱和度预处理：+15% 增强，对抗 VTracer 的颜色平均化
        enhancer = ImageEnhance.Color(img)
        img = enhancer.enhance(1.15)

        buf = io.BytesIO()
        img.save(buf, format="PNG")
        png_bytes = buf.getvalue()"""

new_buf = """        # 饱和度预处理：+15% 增强，对抗 VTracer 的颜色平均化
        enhancer = ImageEnhance.Color(img)
        img = enhancer.enhance(1.15)

        # ========== 高级预处理 ==========
        # 将 PIL 图像转为 OpenCV 格式 (RGB -> BGR)
        cv_img = np.array(img)
        if cv_img.shape[2] == 4:
            cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGBA2BGRA)
        else:
            cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGB2BGR)

        # 根据模式动态决定颜色量化数量
        # 标准: 8 色, 高精度: 16 色, 超高清: 32 色
        num_colors = 16
        if options.color_precision == 6: num_colors = 8
        elif options.color_precision == 8: num_colors = 32

        # 执行预处理
        cv_img = preprocess_image(cv_img, num_colors=num_colors)

        # 将 OpenCV 图像转回 PIL 格式 (BGR -> RGB)
        img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ===============================

        buf = io.BytesIO()
        img.save(buf, format="PNG")
        png_bytes = buf.getvalue()"""

if old_buf in text:
    text = text.replace(old_buf, new_buf)
    target.write_text(text, encoding="utf-8")
    print("OK: 已成功接入预处理模块")
else:
    print("FAIL: 未找到目标代码块，请手动检查")