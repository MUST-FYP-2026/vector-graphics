from pathlib import Path

target = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")

content = '''"""
图像矢量化前的预处理模块。
参考论文：ALIV: Enhancing image vectorization fidelity and editability through adaptive layered techniques (The Visual Computer, 2026)
核心策略：LAB 色彩空间下的保边平滑 + K-Means 颜色量化，消除噪点并减少 VTracer 产生的碎片色块。
"""

import cv2
import numpy as np

def preprocess_image(image: np.ndarray, num_colors: int = 16) -> np.ndarray:
    """
    对输入的 BGR/RGBA 图像进行预处理，优化矢量化效果。
    
    :param image: 原始图像 (numpy array, BGR or BGRA)
    :param num_colors: 目标颜色数
    :return: 预处理后的图像 (numpy array, BGR)
    """
    # 1. 确保是 3 通道 BGR
    if image.shape[2] == 4:
        image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)

    # 2. 转为 LAB 色彩空间（更符合人类视觉感知）
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)

    # 3. 保边平滑（Bilateral Filter）
    # 这可以消除噪点，同时保护边缘不模糊（避免 VTracer 追踪出锯齿）
    smoothed = cv2.bilateralFilter(lab, d=9, sigmaColor=75, sigmaSpace=75)

    # 4. K-Means 颜色量化（在 LAB 空间进行）
    # 将图像数据展平为 (N, 3)
    Z = smoothed.reshape((-1, 3)).astype(np.float32)

    # K-Means 聚类，使用 KMEANS++ 初始化
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(
        Z, num_colors, None, criteria, 10, cv2.KMEANS_PP_CENTERS
    )

    # 重建量化后的图像
    centers = np.uint8(centers)
    quantized = centers[labels.flatten()]
    quantized = quantized.reshape(smoothed.shape)

    # 5. 转回 BGR 色彩空间
    bgr_quantized = cv2.cvtColor(quantized, cv2.COLOR_LAB2BGR)

    return bgr_quantized
'''

target.write_text(content, encoding="utf-8")
print(f"OK: 已创建预处理模块 {target.name}")