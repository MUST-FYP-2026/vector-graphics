from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\admin\page.tsx")
text = p.read_text(encoding="utf-8")

old_block = """      {toast && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[80] px-5 py-2.5 rounded-lg bg-[#f9cf00] text-black font-bold text-sm shadow-2xl">
          {banner}
        </div>
      )}"""

new_block = """      {banner && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[80] px-5 py-2.5 rounded-lg bg-[#f9cf00] text-black font-bold text-sm shadow-2xl animate-in fade-in slide-in-from-bottom-4">
          {banner}
        </div>
      )}"""

if old_block in text:
    text = text.replace(old_block, new_block)
    p.write_text(text, encoding="utf-8")
    print("+ 已修复黄色方框 Bug：toast -> banner，并移动到页面底部")
else:
    print("WARN: 未找到目标代码，请手动检查第 977-981 行")
