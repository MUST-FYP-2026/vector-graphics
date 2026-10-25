import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 重写预处理算法（去掉 Mean Shift） ====================
p_prep = base / "vectorizer" / "app" / "services" / "preprocessor.py"
content = '''"""
图像矢量化前的预处理模块。
核心策略：双边滤波降噪 + LAB 空间自适应 K-Means 量化。
彻底摒弃了 Mean Shift 算法，避免动漫图产生难看的色块断层（水渍感）。
"""

import cv2
import numpy as np

def preprocess_image(image: np.ndarray, color_precision: int = 6) -> np.ndarray:
    # 确保是 3 通道 BGR
    if image.shape[2] == 4:
        image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)

    # 1. 双边滤波：保留锐利边缘的同时，平滑掉噪点
    # d=9: 邻域直径, sigmaColor=30: 颜色相似度容忍度, sigmaSpace=30: 空间距离容忍度
    filtered = cv2.bilateralFilter(image, d=9, sigmaColor=30, sigmaSpace=30)

    # 2. LAB 色彩空间 K-Means 量化
    lab = cv2.cvtColor(filtered, cv2.COLOR_BGR2LAB)
    Z = lab.reshape((-1, 3)).astype(np.float32)
    
    # 根据 color_precision (1~8) 动态映射到 4~32 种颜色
    k = max(4, min(32, int(color_precision * 4)))
    
    # 防止 k 大于图像实际的独特颜色数
    unique_colors = len(np.unique(Z, axis=0))
    if unique_colors < k:
        k = unique_colors

    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(Z, k, None, criteria, 10, cv2.KMEANS_PP_CENTERS)

    centers = np.uint8(centers)
    quantized = centers[labels.flatten()].reshape(lab.shape)

    # 3. 转回 BGR 空间
    result = cv2.cvtColor(quantized, cv2.COLOR_LAB2BGR)
    return result
'''
p_prep.write_text(content, encoding="utf-8")
print("+ preprocessor.py: 已重构为双边滤波 + 自适应 K-Means，消除色斑")


# ==================== 2. 修改“重新转换”逻辑 ====================

def patch_reconvert(filepath, old_btn_click, new_btn_click):
    p = Path(filepath)
    text = p.read_text(encoding="utf-8")
    if old_btn_click in text:
        text = text.replace(old_btn_click, new_btn_click)
        p.write_text(text, encoding="utf-8")
        print(f"+ {p.name}: 重新转换逻辑已修正为退回编辑状态")
    else:
        print(f"WARN: {p.name}: 未找到按钮 onClick 锚点")

# image-to-svg
patch_reconvert(
    base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    "onClick={(e) => { handleConvert(e); if (!statsOpen) setStatsOpen(true); }}",
    "onClick={(e) => { e.stopPropagation(); setResult(null); if (!statsOpen) setStatsOpen(true); }}"
)

# image-upscale
patch_reconvert(
    base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx",
    "onClick={(e) => { handleUpscale(e); if (!statsOpen) setStatsOpen(true); }}",
    "onClick={(e) => { e.stopPropagation(); setResult(null); if (!statsOpen) setStatsOpen(true); }}"
)