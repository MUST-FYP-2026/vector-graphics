from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\stats-banner.tsx")
text = p.read_text(encoding="utf-8")

# 删掉多余的 useState 导入
text = text.replace("import { useState } from 'react';\nimport { useEffect, useState } from 'react';", "import { useEffect, useState } from 'react';")

p.write_text(text, encoding="utf-8")
print("✅ 已删除重复的 useState 导入")