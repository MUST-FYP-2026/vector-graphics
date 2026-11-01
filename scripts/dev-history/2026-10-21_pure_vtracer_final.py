from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 修复 Python：关闭预处理时零损耗 ====================
p_eng = base / "vectorizer" / "app" / "services" / "engines" / "vtracer_engine.py"
t_eng = p_eng.read_text(encoding="utf-8")

# 确保 MAX_IMAGE_SIZE 是 2500
t_eng = re.sub(r"MAX_IMAGE_SIZE\s*=\s*\d+", "MAX_IMAGE_SIZE = 2500", t_eng)

# 把 cv_img 转换的代码全部塞进 if 里面
old_py_logic = """        # ========== 高级预处理 ==========
        # 将 PIL 图像转为 OpenCV 格式 (RGB -> BGR)
        cv_img = np.array(img)
        if cv_img.shape[2] == 4:
            cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGBA2BGRA)
        else:
            cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGB2BGR)

        # 执行预处理
        if getattr(options, 'use_preprocess', False):
            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ==============================="""

new_py_logic = """        # ========== 高级预处理 ==========
        # 只有开启预处理时，才进行 OpenCV 格式转换，否则 0 延迟直通
        if getattr(options, 'use_preprocess', False):
            cv_img = np.array(img)
            if cv_img.shape[2] == 4:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGBA2BGRA)
            else:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGB2BGR)

            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ==============================="""

if old_py_logic in t_eng:
    t_eng = t_eng.replace(old_py_logic, new_py_logic)
    p_eng.write_text(t_eng, encoding="utf-8")
    print("+ Python: 预处理代码已彻底隔离，关闭时不再有 OpenCV 转换损耗")
else:
    print("WARN: Python 代码匹配失败，请检查")


# ==================== 2. 修复前端：恢复极致的画质参数 ====================
p_page = base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")

# 强制覆盖 high 和 ultra 的参数
# 为了保险起见，用正则提取并替换整个 high 和 ultra 块
import re

def force_params(text, mode_name, precision, diff, length, speckle, iterations, splice):
    # 匹配对应的 block
    pattern = rf"({mode_name}:\s*\{{.*?params:\s*\{{)[^}}]+(\}})"
    replacement = rf"\1\n      color_precision: {precision},\n      layer_difference: {diff},\n      length_threshold: {length},\n      filter_speckle: {speckle},\n      max_iterations: {iterations},\n      splice_threshold: {splice},\n    \2"
    return re.sub(pattern, replacement, text, flags=re.DOTALL)

# 恢复高精度：精度8，差异6，平滑2.0，噪点4，迭代20，拼接30
t_page = force_params(t_page, "high", 8, 6, 2.0, 4, 20, 30)

# 恢复超高清：精度8，差异4，平滑1.5，噪点2，迭代30，拼接20
t_page = force_params(t_page, "ultra", 8, 4, 1.5, 2, 30, 20)

p_page.write_text(t_page, encoding="utf-8")
print("+ 前端: 高精度和超高清参数已恢复为最初最高画质（不会因为智能联动再被降级）")