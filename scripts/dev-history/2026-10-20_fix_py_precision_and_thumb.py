from pathlib import Path

# ==================== 1. 修复 Python 端的传参报错 ====================
# 修复 preprocessor.py
p_prep = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")
t_prep = p_prep.read_text(encoding="utf-8")

t_prep = t_prep.replace(
    "def preprocess_image(image: np.ndarray, mode: str = \"standard\") -> np.ndarray:",
    "def preprocess_image(image: np.ndarray, color_precision: int = 6) -> np.ndarray:"
)
t_prep = t_prep.replace(
    """    # 1. 动态计算 Mean Shift 参数
    # color_precision 范围: 1~8 (1 最平滑，8 细节最多)
    sp = 12 - int(mode)  # 1->11, 8->4
    sr = 25 - int(mode) * 2  # 1->23, 8->9""",
    """    # 1. 动态计算 Mean Shift 参数
    # color_precision 范围: 1~8 (1 最平滑，8 细节最多)
    precision = max(1, min(8, color_precision))
    sp = 12 - precision  # 1->11, 8->4
    sr = 25 - precision * 2  # 1->23, 8->9"""
)
p_prep.write_text(t_prep, encoding="utf-8")
print("+ preprocessor.py: 修复了模式传参报错")

# 修复 vtracer_engine.py 的调用
p_eng = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
t_eng = p_eng.read_text(encoding="utf-8")

t_eng = t_eng.replace(
    """        # 执行预处理
        mode_str = "standard"
        if options.color_precision == 8: mode_str = "ultra"
        elif options.color_precision == 7: mode_str = "high"
        
        cv_img = preprocess_image(cv_img, mode=mode_str)""",
    """        # 执行预处理（直接传入颜色精度）
        cv_img = preprocess_image(cv_img, color_precision=options.color_precision)"""
)
p_eng.write_text(t_eng, encoding="utf-8")
print("+ vtracer_engine.py: 修复了调用参数")


# ==================== 2. 移除滑块手柄的外层白圈 ====================
p_ui = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
t_ui = p_ui.read_text(encoding="utf-8")

# 移除 border-2 和 border-white
t_ui = t_ui.replace(
    """                                     [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                                     [&::-webkit-slider-thumb]:border-2
                                     [&::-webkit-slider-thumb]:border-white
                                     [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(249,207,0,0.8)]""",
    """                                     [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                                     [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.8)]"""
)
p_ui.write_text(t_ui, encoding="utf-8")
print("+ image-info-panel.tsx: 去除了滑块外层白圈")
