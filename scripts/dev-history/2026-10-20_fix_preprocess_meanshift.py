from pathlib import Path

# ==================== 1. 重写 preprocessor.py ====================
prep_file = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")

content = '''"""
图像矢量化前的预处理模块。
核心策略：均值漂移（Mean Shift）滤波 + 轻度锐化。
Mean Shift 能生成边缘锐利的色块，非常适合 VTracer 追踪，且不会产生墨水浸染感。
"""

import cv2
import numpy as np

def preprocess_image(image: np.ndarray, mode: str = "standard") -> np.ndarray:
    """
    对输入的 BGR/RGBA 图像进行预处理，优化矢量化效果。
    
    :param image: 原始图像 (numpy array, BGR or BGRA)
    :param mode: 档位 "standard", "high", "ultra"
    :return: 预处理后的图像 (numpy array, BGR)
    """
    # 确保是 3 通道 BGR
    if image.shape[2] == 4:
        image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)

    # 1. 根据档位设置 Mean Shift 参数
    # sp: 空间窗口半径 (越大越平滑，细节越少)
    # sr: 颜色窗口半径 (越大颜色合并越厉害)
    if mode == "standard":
        sp, sr = 10, 20
    elif mode == "ultra":
        sp, sr = 6, 15
    else: # high
        sp, sr = 8, 18

    # 2. Mean Shift 滤波：平滑色块，保留边缘
    filtered = cv2.pyrMeanShiftFiltering(image, sp=sp, sr=sr)

    # 3. 轻度锐化（Unsharp Mask），强化边缘，让 VTracer 抓得更准
    gaussian = cv2.GaussianBlur(filtered, (0, 0), 3.0)
    sharpened = cv2.addWeighted(filtered, 1.5, gaussian, -0.5, 0)

    return sharpened
'''
prep_file.write_text(content, encoding="utf-8")
print("OK: preprocessor.py 已重写为 Mean Shift + 锐化")


# ==================== 2. 修复 vtracer_engine.py ====================
engine_file = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
text = engine_file.read_text(encoding="utf-8")

# 移除之前叠加的饱和度增强
old_enhance = """        # 饱和度预处理：+15% 增强，对抗 VTracer 的颜色平均化
        enhancer = ImageEnhance.Color(img)
        img = enhancer.enhance(1.15)"""
new_enhance = """        # 饱和度增强已移除（交给预处理和 VTracer 原生处理）"""
if old_enhance in text:
    text = text.replace(old_enhance, new_enhance)
    print("+ 移除了副作用较大的饱和度增强")

# 替换调用参数，改为传 mode
old_call = """        # 根据模式动态决定颜色量化数量
        # 标准: 8 色, 高精度: 16 色, 超高清: 32 色
        num_colors = 16
        if options.color_precision == 6: num_colors = 8
        elif options.color_precision == 8: num_colors = 32

        # 执行预处理
        cv_img = preprocess_image(cv_img, num_colors=num_colors)"""
new_call = """        # 执行预处理
        mode_str = "standard"
        if options.color_precision == 8: mode_str = "ultra"
        elif options.color_precision == 7: mode_str = "high"
        
        cv_img = preprocess_image(cv_img, mode=mode_str)"""
        
if old_call in text:
    text = text.replace(old_call, new_call)
    print("+ 更新了 preprocess_image 的调用参数")

engine_file.write_text(text, encoding="utf-8")
print("OK: vtracer_engine.py 修改完成")