from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")
text = p.read_text(encoding="utf-8")

old_logic = """    # 1. 根据档位设置 Mean Shift 参数
    # sp: 空间窗口半径 (越大越平滑，细节越少)
    # sr: 颜色窗口半径 (越大颜色合并越厉害)
    if mode == "standard":
        sp, sr = 10, 20
    elif mode == "ultra":
        sp, sr = 6, 15
    else: # high
        sp, sr = 8, 18"""
        
new_logic = """    # 1. 动态计算 Mean Shift 参数
    # color_precision 范围: 1~8 (1 最平滑，8 细节最多)
    sp = 12 - int(mode)  # 1->11, 8->4
    sr = 25 - int(mode) * 2  # 1->23, 8->9"""
        
if old_logic in text:
    text = text.replace(old_logic, new_logic)
    print("+ preprocessor.py: 根据 color_precision 动态计算平滑度")
    
p.write_text(text, encoding="utf-8")