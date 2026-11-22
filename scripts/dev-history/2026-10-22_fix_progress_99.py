from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

pages = [
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
]

for p in pages:
    if not p.exists(): continue
    text = p.read_text(encoding="utf-8")

    # 1. 确保 handleConvert 成功时调用 genProgress.complete()
    # 找到 setResult(res) 的地方
    if "setResult(res);" in text:
        # 确保 complete() 被调用且在 setResult 前面
        if "await genProgress.complete();" not in text.split("setResult(res);")[0][-200:]:
            text = text.replace("setResult(res);", "await genProgress.complete();\n        setResult(res);")
            print(f"+ {p.name}: 恢复了 genProgress.complete() 调用")

    # 2. 确保 <img> 标签的 onLoad 正确绑定
    # 匹配可能包含 onLoad 的 img 标签，强制加上 onLoad={() => genProgress.close()}
    pattern = r"<img\s+src=\{assetUrl\(result\.svgUrl\)\}(.*?)/>"
    def repl(m):
        props = m.group(1)
        # 移除旧的 onLoad
        props = re.sub(r"onLoad=\{[^\}]+\}", "", props)
        return f"<img src={{assetUrl(result.svgUrl)}} {props} onLoad={{() => genProgress.close()}} />"
    
    if "result.svgUrl" in text:
        text = re.sub(pattern, repl, text, count=1, flags=re.DOTALL)
        print(f"+ {p.name}: 重新绑定了 img 的 onLoad 事件")

    p.write_text(text, encoding="utf-8")
