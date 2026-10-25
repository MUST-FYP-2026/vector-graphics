from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\preprocessor.py")
text = p.read_text(encoding="utf-8")

# 在 return result 之前插入饱和度增强
if "cv2.cvtColor(result, cv2.COLOR_BGR2HSV)" not in text:
    old_ret = "    result = cv2.cvtColor(quantized, cv2.COLOR_LAB2BGR)\n    return result"
    new_ret = """    result = cv2.cvtColor(quantized, cv2.COLOR_LAB2BGR)
    
    # 4. 饱和度补偿：K-Means 会拉平颜色，这里补偿 15% 的饱和度
    hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype("float32")
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.15, 0, 255) # 饱和度增加 15%
    result = cv2.cvtColor(hsv.astype("uint8"), cv2.COLOR_HSV2BGR)
    
    return result"""
    
    if old_ret in text:
        text = text.replace(old_ret, new_ret)
        p.write_text(text, encoding="utf-8")
        print("OK: 在 preprocessor.py 中加入了饱和度增强")
    else:
        print("WARN: 没找到 return 语句")
else:
    print("= 饱和度增强已存在")