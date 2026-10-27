from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\community\posts\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 添加状态和点击外部关闭的逻辑
if "const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);" not in text:
    # 插入状态
    text = text.replace(
        "const [size, setSize] = useState(24);",
        "const [size, setSize] = useState(24);\n  const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);\n  const sizeDropdownRef = useRef<HTMLDivElement>(null);"
    )
    # 确保引入了 useRef
    if "useRef" not in text.split("from 'react'")[0]:
        text = text.replace("import { useState, useEffect", "import { useState, useEffect, useRef")
        
    # 插入点击外部关闭的 useEffect (放在组件内部的任意 return 之前)
    effect_code = """
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sizeDropdownRef.current && !sizeDropdownRef.current.contains(event.target as Node)) {
        setIsSizeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
"""
    text = text.replace("const totalPages =", effect_code + "\n  const totalPages =")


# 2. 替换原生 select 为自定义下拉组件
# 使用正则匹配原来的下拉框代码
old_select_pattern = r'<div className="flex items-center gap-3 text-sm">\s*<span className="text-\[#f2f2f2\]/60 font-medium">每页显示</span>\s*<div className="relative">\s*<select.*?</select>\s*<div className="absolute.*?</div>\s*</div>\s*</div>'

new_dropdown = '''<div className="flex items-center gap-3 text-sm">
                <span className="text-[#f2f2f2]/60 font-medium">每页显示</span>
                <div className="relative" ref={sizeDropdownRef}>
                  <button
                    onClick={() => setIsSizeDropdownOpen(!isSizeDropdownOpen)}
                    className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-white transition-all shadow-sm"
                  >
                    {size} 个
                    <svg width="10" height="6" viewBox="0 0 10 6" fill="none" className={`transition-transform duration-200 ${isSizeDropdownOpen ? 'rotate-180' : ''}`}>
                      <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                  
                  {isSizeDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-24 py-1.5 rounded-xl bg-[#15161a]/95 backdrop-blur-xl border border-white/10 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2">
                      {PAGE_SIZE_OPTIONS.map((n) => (
                        <button
                          key={n}
                          onClick={() => {
                            setSize(n);
                            setPage(1);
                            setIsSizeDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                            size === n 
                              ? 'text-[#f9cf00] bg-[#f9cf00]/10 font-medium' 
                              : 'text-white/70 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          {n} 个
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>'''

new_text, count = re.subn(old_select_pattern, new_dropdown, text, flags=re.DOTALL)

if count > 0:
    p.write_text(new_text, encoding="utf-8")
    print("✅ 已成功将原生 select 替换为暗黑毛玻璃自定义下拉框！")
else:
    print("WARN: 正则未匹配到旧的 select 代码，尝试直接行号或字符串替换")
    # 兜底替换逻辑（简化版）
    if "<select" in text:
        # 这里做一个比较直接的兜底，找到 select 开始和结束，暴力替换整块
        start = text.find('<select')
        end = text.find('</select>') + len('</select>')
        # 找出它外层的 div
        outer_start = text.rfind('<div className="flex items-center gap-3 text-sm">', 0, start)
        outer_end = text.find('</div>', text.find('</div>', text.find('</div>', end) + 6) + 6) + 6
        
        if outer_start != -1 and outer_end != -1:
            text = text[:outer_start] + new_dropdown + text[outer_end:]
            p.write_text(text, encoding="utf-8")
            print("✅ 已通过兜底逻辑完成替换")
'''