import sys
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
files = [
    (base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx", True),
    (base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx", False),
    (base / "components" / "svg-to-png-panel.tsx", False)
]

for p, has_file_image in files:
    if not p.exists():
        print(f"FAIL: {p} 不存在")
        continue
    
    lines = p.read_text(encoding="utf-8").splitlines()
    changed = False
    
    for i, line in enumerate(lines):
        if "from 'lucide-react';" in line:
            # 直接替换成正确的 import 字符串
            base_icons = "ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, PanelRightOpen, ChevronRight, ChevronLeft"
            if "svg-to-png-panel" in str(p):
                base_icons = "Upload, Download, Save, FileImage, Loader2, X, ZoomIn, StopCircle, ArrowRight, Check, Sparkles, Clock, PanelRightOpen, ChevronRight, ChevronLeft"
            elif has_file_image:
                base_icons = "ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, FileImage, PanelRightOpen, ChevronRight, ChevronLeft"
            
            lines[i] = f"import {{ {base_icons} }} from 'lucide-react';"
            changed = True
            print(f"+ {p.name}: 修复 lucide-react 导入")
            break
            
    if changed:
        p.write_bytes(("\n".join(lines) + "\n").encode("utf-8"))
