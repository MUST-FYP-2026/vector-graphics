from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-upscale\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 确保调用 complete()
if "setResult(res);" in text:
    if "await genProgress.complete();" not in text.split("setResult(res);")[0][-200:]:
        text = text.replace("setResult(res);", "await genProgress.complete();\n        setResult(res);")
        print("+ image-upscale: 恢复了 genProgress.complete() 调用")

# 2. 给超分结果的图片加上 onLoad 事件
# 超分结果的图片使用的是 result.resultUrl
pattern = r"<img\s+src=\{assetUrl\(result\.resultUrl\)\}(.*?)/>"
def repl(m):
    props = m.group(1)
    # 移除旧的 onLoad
    props = re.sub(r"onLoad=\{[^\}]+\}", "", props)
    return f"<img src={{assetUrl(result.resultUrl)}} {props} onLoad={{() => genProgress.close()}} />"

if "result.resultUrl" in text:
    new_text = re.sub(pattern, repl, text, count=1, flags=re.DOTALL)
    if new_text != text:
        text = new_text
        print("+ image-upscale: 给 resultUrl 的 img 加上了 onLoad 事件")
    else:
        print("WARN: 未匹配到 img 标签，检查一下代码结构")
else:
    print("WARN: 没找到 result.resultUrl")

p.write_text(text, encoding="utf-8")