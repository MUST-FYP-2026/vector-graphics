from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")

content = '''"""
图像矢量化前的预处理模块。
核心策略：双边滤波降噪 + 快速 K-Means 量化 + 饱和度补偿。
优化：在低分辨率图上计算 K-Means 质心，分块映射回原图，彻底解决大图卡死。
"""

import cv2
import numpy as np

def preprocess_image(image: np.ndarray, color_precision: int = 6) -> np.ndarray:
    # 1. 确保是 3 通道 BGR
    if image.shape[2] == 4:
        image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)

    # 2. 双边滤波：保留锐利边缘的同时，平滑掉噪点
    filtered = cv2.bilateralFilter(image, d=9, sigmaColor=30, sigmaSpace=30)

    # 3. LAB 色彩空间 K-Means 量化
    lab = cv2.cvtColor(filtered, cv2.COLOR_BGR2LAB)
    
    # 为了保证速度，在不超过 50 万像素的缩略图上跑 K-Means
    h, w = lab.shape[:2]
    MAX_PIXELS = 500_000
    if h * w > MAX_PIXELS:
        scale = (MAX_PIXELS / (h * w)) ** 0.5
        small_lab = cv2.resize(lab, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    else:
        small_lab = lab
        
    Z = small_lab.reshape((-1, 3)).astype(np.float32)
    k = max(16, min(128, int(color_precision * 16)))
    
    # 迭代次数设为 10，尝试次数设为 1，极大提升速度
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 10, 1.0)
    _, _, centers = cv2.kmeans(Z, k, None, criteria, 1, cv2.KMEANS_PP_CENTERS)
    
    # 分块将原图映射到最近的质心
    flat_lab = lab.reshape((-1, 3)).astype(np.float32)
    labels_flat = np.zeros(flat_lab.shape[0], dtype=np.int32)
    batch_size = 500_000
    
    for i in range(0, flat_lab.shape[0], batch_size):
        batch = flat_lab[i:i+batch_size]
        # 计算 batch 中的像素与所有质心的距离
        distances = np.linalg.norm(batch[:, None, :] - centers[None, :, :], axis=2)
        labels_flat[i:i+batch_size] = np.argmin(distances, axis=1)
        
    centers = np.uint8(centers)
    quantized = centers[labels_flat].reshape(lab.shape)

    # 4. 转回 BGR 空间
    result = cv2.cvtColor(quantized, cv2.COLOR_LAB2BGR)

    # 5. 饱和度补偿：补偿 K-Means 拉平的颜色
    hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype("float32")
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.15, 0, 255)
    result = cv2.cvtColor(hsv.astype("uint8"), cv2.COLOR_HSV2BGR)

    return result
'''
p.write_text(content, encoding="utf-8")
print("OK: preprocessor.py 已重写，移除了耗时操作")