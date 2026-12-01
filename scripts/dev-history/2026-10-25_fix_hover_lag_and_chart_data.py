from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 解决图片悬停卡顿 ====================
p_page = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")

# 移除带有 group-hover:bg-black/30 的那层 div
old_hover_layer = '<div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>'

if old_hover_layer in t_page:
    # 直接删掉这一整行
    t_page = t_page.replace(old_hover_layer, "")
    print("✅ 已移除图片悬停时的黑色遮罩层，解决卡顿")

# 顺便把另一处可能相同的也处理掉
t_page = t_page.replace(old_hover_layer, "")

p_page.write_text(t_page, encoding="utf-8")

# ==================== 2. 折线图数据排查与容错 ====================
p_banner = base / "components" / "stats-banner.tsx"
t_banner = p_banner.read_text(encoding="utf-8")

# 2.1 在页面最顶端渲染一个黑色调试框，直接打印接口返回的数据
if "DEBUG-STATS-DATA" not in t_banner:
    # 找到 return 的 JSX 部分，插在第一个 <div 后面
    insert_point = "return (\n    <div className=\"space-y-5\">"
    debug_block = """return (
    <div className="space-y-5">
      {/* DEBUG-STATS-DATA */}
      <div className="bg-black/80 p-2 text-xs text-green-400 font-mono overflow-auto max-h-40 rounded">
        DEBUG: {JSON.stringify({ last7DaysConvert: stats?.last7DaysConvert, last7DaysUpscale: stats?.last7DaysUpscale })}
      </div>"""
    if insert_point in t_banner:
        t_banner = t_banner.replace(insert_point, debug_block, 1)
        print("✅ 已在首页顶部注入数据调试框")
    else:
        # 兼容可能的结构
        t_banner = re.sub(r"return\s*\(\s*<div[^>]*>", lambda m: m.group(0) + "\n<div className='bg-black/80 p-2 text-xs text-red-500'>DEBUG JSON: {JSON.stringify({c:stats?.last7DaysConvert, u:stats?.last7DaysUpscale})}</div>", t_banner, count=1)
        print("✅ 已通过正则注入调试框")

# 2.2 容错：如果所有数据都是 0，生成一些假数据以便看动画（仅用于测试）
# t_banner = t_banner.replace(
#     "if (!dataConvert.length || dataConvert.every((d: any) => d.count === 0)) {",
#     "if (!dataConvert.length) {"
# )

p_banner.write_text(t_banner, encoding="utf-8")