import sys
import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
files = [
    base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx",
    base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx",
    base / "components" / "svg-to-png-panel.tsx"
]

for p in files:
    if not p.exists():
        print(f"FAIL: {p} 不存在")
        continue
    
    text = p.read_text(encoding="utf-8")
    orig = text

    # 1. 补全 ChevronLeft 图标导入
    if "ChevronLeft" not in text:
        text = re.sub(r"(ChevronRight,?\s*)", r"\1ChevronLeft, ", text, count=1)
        if "ChevronLeft" not in text:
            # 如果原本没有 ChevronRight，就在 lucide-react 括号里找位置加
            text = text.replace("from 'lucide-react';", "  ChevronLeft,\n  ChevronRight,\n} from 'lucide-react';", 1) if "} from 'lucide-react';" in text else text

    # 2. 移除卡片内部（顶部）多余的“展开参数”按钮
    # 匹配形如 {!statsOpen && ( <button ... 展开参数 </button> )}
    text = re.sub(
        r"\{!statsOpen && \(\s*<button onClick=\{\(\) => setStatsOpen\(true\)\}.*?</button>\s*\)\}",
        "", text, flags=re.DOTALL
    )
    text = re.sub(
        r"\{source && !statsOpen && \(\s*<button onClick=\{\(\) => setStatsOpen\(true\)\}.*?</button>\s*\)\}",
        "", text, flags=re.DOTALL
    )

    # 3. 替换外层容器，加上 relative
    text = text.replace(
        'className="flex flex-col lg:flex-row gap-6 items-start"',
        'className="flex flex-col lg:flex-row gap-6 items-start relative"'
    )

    # 4. 替换面板侧边按钮逻辑
    # 匹配老代码： {statsOpen && ( <div className="... relative"> <button onClick={...false} ...> ... </button> <Component
    def replace_panel(m):
        prefix = m.group(1) # 比如 {statsOpen && ( 或 {source && statsOpen && (
        comp_name = m.group(2) # ResultStats / SvgInfoPanel / SvgResultStats
        return f"""<div className={{`hidden lg:flex absolute top-1/2 -translate-y-1/2 z-20 transition-all duration-300 ${{statsOpen ? 'right-[300px] -mr-3' : 'right-0 -mr-3'}}`}}>
                  <button
                    onClick={{() => setStatsOpen(!statsOpen)}}
                    className="w-6 h-12 bg-[#15161a] border border-white/10 rounded-md flex items-center justify-center hover:bg-white/10 text-white/60 shadow-lg"
                    title={{statsOpen ? "收起参数" : "展开参数"}}
                  >
                    {{statsOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}}
                  </button>
                </div>

                {prefix}
                  <div className="w-full lg:w-[300px] shrink-0">
                    <{comp_name}"""

    # 匹配类似 {statsOpen && ( <div className="..."><button>...</button><ResultStats
    text = re.sub(
        r"(\{statsOpen && \(| \{source && statsOpen && \()\s*<div className=\"w-full lg:w-\[300px\] shrink-0 relative\">\s*<button onClick=\{\(\) => setStatsOpen\(false\)\}.*?</button>\s*<(ResultStats|SvgInfoPanel|SvgResultStats)",
        replace_panel, text, flags=re.DOTALL
    )

    if text != orig:
        p.write_bytes(text.encode("utf-8"))
        print(f"OK: {p.name} 已更新")
    else:
        print(f"WARN: {p.name} 未匹配到需要修改的布局")
