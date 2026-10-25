from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 恢复 Python 尺寸限制为 2500 ====================
p_eng = base / "vectorizer" / "app" / "services" / "engines" / "vtracer_engine.py"
t_eng = p_eng.read_text(encoding="utf-8")
t_eng = re.sub(r"MAX_IMAGE_SIZE\s*=\s*\d+", "MAX_IMAGE_SIZE = 2500", t_eng)

# 确保关闭预处理时，绝对不碰 OpenCV 格式转换
old_logic = """        # ========== 高级预处理 ==========
        if getattr(options, 'use_preprocess', False):
            # 将 PIL 图像转为 OpenCV 格式 (RGB -> BGR)
            cv_img = np.array(img)
            if cv_img.shape[2] == 4:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGBA2BGRA)
            else:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGB2BGR)

            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ==============================="""
new_logic = """        # ========== 高级预处理 ==========
        # 绝对纯净：只有开启预处理时才引入 OpenCV 和 numpy 转换
        if getattr(options, 'use_preprocess', False):
            # 将 PIL 图像转为 OpenCV 格式 (RGB -> BGR)
            cv_img = np.array(img)
            if cv_img.shape[2] == 4:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGBA2BGRA)
            else:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGB2BGR)

            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ==============================="""

if old_logic in t_eng:
    t_eng = t_eng.replace(old_logic, new_logic)
    p_eng.write_text(t_eng, encoding="utf-8")
    print("+ Python: 已恢复 MAX_IMAGE_SIZE=2500，关掉预处理时纯走原生流程")
else:
    print("WARN: Python 预处理代码块不匹配，请手动检查")


# ==================== 2. 恢复前端 MODES 的原始极端参数 ====================
p_page = base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")

old_modes = """  high: {
    label: '高精度',
    short: '细节优先',
    description: '保留更多颜色和细节，适合有渐变的插画',
    suitable: '插画、有渐变的图片',
    output: '文件中等，细节丰富',
    estimate: '约 5-15 秒',
    params: {
      color_precision: 6,
      layer_difference: 8,
      length_threshold: 2.0,
      filter_speckle: 4,
      max_iterations: 15,
      splice_threshold: 30,
    },
  },
  ultra: {
    label: '超高清',
    short: '极致细节',
    description: '还原更多细节，渐变过渡更平滑，适合复杂插画',
    suitable: '需要极高清晰度的场景',
    output: '文件较大，细节丰富',
    estimate: '约 15-30 秒',
    params: {
      color_precision: 8,
      layer_difference: 6,
      length_threshold: 1.5,
      filter_speckle: 4,
      max_iterations: 15,
      splice_threshold: 20,
    },
  },"""

new_modes = """  high: {
    label: '高精度',
    short: '细节优先',
    description: '保留更多颜色和细节，适合有渐变的插画',
    suitable: '插画、有渐变的图片',
    output: '文件中等，细节丰富',
    estimate: '约 5-30 秒',
    params: {
      color_precision: 8,
      layer_difference: 6,
      length_threshold: 2.0,
      filter_speckle: 4,
      max_iterations: 20,
      splice_threshold: 30,
    },
  },
  ultra: {
    label: '超高清',
    short: '极致细节',
    description: '最大程度还原细节，渐变过渡更平滑，文件最大，适合专业场景',
    suitable: '需要印刷、专业设计',
    output: '文件最大，渐变最平滑',
    estimate: '约 1-3 分钟',
    params: {
      color_precision: 8,
      layer_difference: 4,
      length_threshold: 1.5,
      filter_speckle: 2,
      max_iterations: 30,
      splice_threshold: 20,
    },
  },"""

if old_modes in t_page:
    t_page = t_page.replace(old_modes, new_modes)
    p_page.write_text(t_page, encoding="utf-8")
    print("+ 前端: 已恢复原本的极度追求细节的参数（超高清 8/4/30 等）")
else:
    print("WARN: 前端 MODES 未匹配，可能已经被恢复过了")