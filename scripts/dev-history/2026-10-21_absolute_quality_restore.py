from pathlib import Path
import re

# 恢复 preprocessor 的纯净度（如果之前有改动的话）
p_prep = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")
if p_prep.exists():
    t_prep = p_prep.read_text(encoding="utf-8")
    # 保证 K-Means 的 k 值足够大（128色），不损失颜色层次
    t_prep = re.sub(r"k\s*=\s*max\(.*?\)", "k = max(64, min(256, int(color_precision * 32)))", t_prep)
    p_prep.write_text(t_prep, encoding="utf-8")
    print("+ preprocessor.py: 色数上限提高到了 256 色，保留极致细节")

# 彻底清理 vtracer_engine.py 里的强制干预
p_eng = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
t_eng = p_eng.read_text(encoding="utf-8")

# 1. 恢复原始的最大尺寸 2500
t_eng = re.sub(r"MAX_IMAGE_SIZE\s*=\s*\d+", "MAX_IMAGE_SIZE = 2500", t_eng)

# 2. 移除所有强制 final_color_precision / final_layer_difference 的逻辑
# 直接找到调用 vtracer 的地方，强制用原始参数
old_call_block = re.search(r"        # 智能压制.*?svg_str = vtracer\.convert_raw_image_to_svg\(.*?\)", t_eng, flags=re.DOTALL)
if old_call_block:
    new_call_block = """        # 纯净调用，完全尊重用户参数，不做任何阉割
        svg_str = vtracer.convert_raw_image_to_svg(
            png_bytes,
            colormode=options.colormode,
            hierarchical=options.hierarchical,
            mode=options.mode,
            filter_speckle=options.filter_speckle,
            color_precision=options.color_precision,
            layer_difference=options.layer_difference,
            corner_threshold=options.corner_threshold,
            length_threshold=options.length_threshold,
            max_iterations=options.max_iterations,
            splice_threshold=options.splice_threshold,
            path_precision=options.path_precision,
        )"""
    t_eng = t_eng.replace(old_call_block.group(0), new_call_block)
    p_eng.write_text(t_eng, encoding="utf-8")
    print("+ vtracer_engine.py: 已移除所有强制限制，参数原汁原味传递")
else:
    print("WARN: 没有找到之前添加的限制块，可能是被正则吞了，请检查代码")