from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\services\engines\vtracer_engine.py")
text = p.read_text(encoding="utf-8")

# 将限制改为 2000
text = re.sub(r"MAX_IMAGE_SIZE\s*=\s*\d+", "MAX_IMAGE_SIZE = 2000", text)

p.write_text(text, encoding="utf-8")
print("OK: 已将 MAX_IMAGE_SIZE 设置为 2000")