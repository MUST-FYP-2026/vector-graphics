from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\stats-banner.tsx")
text = p.read_text(encoding="utf-8")

# 1. 替换动画 CSS 样式
old_style = """        <style>{`
          @keyframes draw-line {
            to { stroke-dashoffset: 0; }
          }
          @keyframes pop-point {
            0% { transform: scale(0); opacity: 0; }
            60% { transform: scale(1.5); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
          .line-path {
            stroke-dasharray: 2000;
            stroke-dashoffset: 2000;
            animation: draw-line 1.2s ease-out forwards;
            animation-delay: 0.6s; /* 等待点出现后再连线 */
          }
          .point-node {
            transform-origin: center;
            animation: pop-point 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
            opacity: 0;
          }
        `}</style>"""

new_style = """        <style>{`
          @keyframes draw-line {
            from { stroke-dashoffset: 2000; }
            to { stroke-dashoffset: 0; }
          }
          @keyframes fade-in {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          .line-path {
            stroke-dasharray: 2000;
            animation: draw-line 0.8s ease-out forwards;
            animation-delay: 0.4s; /* 延迟 0.4 秒再开始连线 */
          }
          .point-node {
            animation: fade-in 0.2s ease-out forwards;
            opacity: 0;
          }
        `}</style>"""

if old_style in text:
    text = text.replace(old_style, new_style)
    print("✅ 已简化 CSS 动画：去除回弹，改为简单的淡入和连线")
else:
    # 兼容可能被修改过样式的兜底正则
    text = re.sub(r"<style>\{`.*?`\}</style>", new_style, text, flags=re.DOTALL)
    print("✅ 已通过正则替换动画样式")

# 2. 把线调细 (从 2.5 调成 1.5)
text = text.replace('strokeWidth="2.5"', 'strokeWidth="1.5"')
print("✅ 折线粗细已从 2.5 改为 1.5")

# 3. 把点调小 (半径从 4 调成 2.5)，并去掉点出场的延迟累加(不需要 i * 0.05s，同时出现即可)
text = text.replace('r="4" fill="#f9cf00"', 'r="2.5" fill="#f9cf00"')
text = text.replace('r="4" fill="#3b82f6"', 'r="2.5" fill="#3b82f6"')

# 去掉圆点上的 delay
text = text.replace('style={{ animationDelay: `${i * 0.05}s` }}', '')

p.write_text(text, encoding="utf-8")
print("OK: 折线图样式与动画已成功瘦身！")