from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\community\posts\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 添加状态
if "const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);" not in text:
    text = text.replace(
        "const [size, setSize] = useState(24);",
        "const [size, setSize] = useState(24);\n  const [isSizeDropdownOpen, setIsSizeDropdownOpen] = useState(false);\n  const sizeDropdownRef = useRef<HTMLDivElement>(null);"
    )
    if "useRef" not in text.split("from 'react'")[0]:
        text = text.replace("import { useState, useEffect", "import { useState, useEffect, useRef")
        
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

# 2. 定义新的下拉框 HTML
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

# 3. 定位并替换原来的 select 代码块
# 使用正则匹配 flex items-center gap-3 下面包着的 select
pattern = r'<div className="flex items-center gap-3 text-sm">\s*<span[^>]*>每页显示</span>\s*<div className="relative">\s*<select[\s\S]*?</select>\s*<div className="absolute[^>]*>[\s\S]*?</div>\s*</div>\s*</div>'
new_text, count = re.subn(pattern, new_dropdown, text)

if count > 0:
    p.write_text(new_text, encoding="utf-8")
    print("✅ 已成功将原生 select 替换为自定义下拉框！")
else:
    # 如果结构有差异，直接用暴力字符串替换
    old_select_start = text.find('<span className="text-[#f2f2f2]/50">每页</span>')
    if old_select_start == -1:
         old_select_start = text.find('<span className="text-[#f2f2f2]/60 font-medium">每页显示</span>')
         
    if old_select_start != -1:
        # 向前找外层 div 开头
        outer_start = text.rfind('<div className="flex items-center gap-2 text-sm">', 0, old_select_start)
        if outer_start == -1:
             outer_start = text.rfind('<div className="flex items-center gap-3 text-sm">', 0, old_select_start)
             
        # 向后找 select 及后面的 div 结束
        select_end = text.find('</select>', old_select_start)
        if select_end != -1:
            # 找到 </select> 后面的 </div> 闭合
            div_end = text.find('</div>', select_end) # 第一层 div (包含 select 和箭头的 relative)
            if div_end != -1:
                div_end = text.find('</div>', div_end + 6) # 第二层 div (包含 每页 和 relative)
                
                if outer_start != -1 and div_end != -1:
                    text = text[:outer_start] + new_dropdown + text[div_end + 6:]
                    p.write_text(text, encoding="utf-8")
                    print("✅ 通过兜底暴力替换成功！")
                else:
                    print("❌ 无法定位完整的 div 区域，请手动检查。")
        else:
             print("❌ 无法找到 </select>")
    else:
        print("❌ 找不到 '每页显示' 的文字锚点。")