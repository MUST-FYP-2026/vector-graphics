from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
text = p.read_text(encoding="utf-8")

old_logic = """        # 智能压制：如果开启了预处理，除了限制颜色精度，还要限制图层差异
        final_layer_difference = options.layer_difference
        if getattr(options, 'use_preprocess', False):
            final_color_precision = min(6, final_color_precision)
            final_max_iterations = min(15, final_max_iterations)
            # 图层差异太小会生成海量碎片，强制最小为 8
            final_layer_difference = max(8, final_layer_difference)"""

new_logic = """        # 智能压制：如果开启了预处理，由于颜色已被压榨到 128 色，无需 VTracer 再去死抠颜色精度
        final_layer_difference = options.layer_difference
        if getattr(options, 'use_preprocess', False):
            final_color_precision = min(6, final_color_precision)
            final_max_iterations = min(15, final_max_iterations)
            # 图层差异完全尊重用户选择，不再强制抬高"""

if old_logic in text:
    text = text.replace(old_logic, new_logic)
    p.write_text(text, encoding="utf-8")
    print("OK: 已移除 layer_difference 的强制兜底，将质量控制权还给用户")
else:
    print("WARN: 未找到目标代码，可能已经被修改")