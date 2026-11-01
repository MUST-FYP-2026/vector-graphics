from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
text = p.read_text(encoding="utf-8")

if "import cv2" not in text:
    text = text.replace("import io\nimport vtracer", "import io\nimport cv2\nimport vtracer")
    p.write_text(text, encoding="utf-8")
    print("OK: 已补全 import cv2")
else:
    print("= import cv2 已存在，无需修改")