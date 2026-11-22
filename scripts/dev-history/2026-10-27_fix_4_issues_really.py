from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端：清理 SEARCH_RESULT 缓存 ====================
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "community" / "service" / "PostService.java"
if p_svc.exists():
    t = p_svc.read_text(encoding="utf-8")
    # 找到 create 方法的 CacheEvict
    old_evict = '@CacheEvict(value = { "tags", CacheNames.POST_LIST }, allEntries = true)'
    new_evict = '@CacheEvict(value = { "tags", CacheNames.POST_LIST, CacheNames.SEARCH_RESULT }, allEntries = true)'
    if old_evict in t:
        t = t.replace(old_evict, new_evict)
        p_svc.write_text(t, encoding="utf-8")
        print("✅ 后端：已强制在发布作品时清理 SEARCH_RESULT 缓存（解决发布不更新）")

# ==================== 2. 前端 page.tsx：修复异步轮询时参数丢失 ====================
p_page = base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
if p_page.exists():
    t = p_page.read_text(encoding="utf-8")
    # 找到轮询成功的那段代码
    old_final_res = "const finalRes: ConvertResponse = {\n                ...res,\n                status: 'success',\n                svgUrl: pollRes.resultUrl,\n              };"
    new_final_res = "const finalRes: ConvertResponse = {\n                ...res,\n                ...pollRes, // 关键修复：把轮询拿到的完整统计数据（尺寸、大小、路径数等）合并进来\n                status: 'success',\n                svgUrl: pollRes.resultUrl,\n              };"
    
    if old_final_res in t:
        t = t.replace(old_final_res, new_final_res)
        p_page.write_text(t, encoding="utf-8")
        print("✅ 前端：已修复异步轮询时右侧面板参数为空的问题")
    else:
        print("⚠️ 警告：未找到轮询合并代码块，可能格式有变")

# ==================== 3. 前端 posts 页面：修复下拉框遮挡 ====================
p_posts = base / "frontend" / "src" / "app" / "community" / "posts" / "page.tsx"
if p_posts.exists():
    t = p_posts.read_text(encoding="utf-8")
    # 给包含筛选栏的 glass-card 加上 z-index 和 relative
    # 防止之前的正则没匹配到，直接暴力替换
    old_card = '<div className="glass-card p-4 mb-6">'
    new_card = '<div className="glass-card p-4 mb-6 relative z-40">'
    if old_card in t:
        t = t.replace(old_card, new_card)
        print("✅ 前端：已给筛选栏容器加上 relative z-40")
        
    # 确保下拉框的 z-[100] 依然在
    if "z-[100]" not in t:
         t = t.replace('z-50 animate-in', 'z-[100] animate-in')
         
    p_posts.write_text(t, encoding="utf-8")

# ==================== 4. 前端 publish 页面：优化卡顿 ====================
p_pub = base / "frontend" / "src" / "app" / "community" / "publish" / "page.tsx"
if p_pub.exists():
    t = p_pub.read_text(encoding="utf-8")
    # 给选图的按钮加上 will-change 和 active 缩放，让视觉上不那么像卡住
    old_btn = 'className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${'
    new_btn = 'className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all active:scale-95 ${'
    if old_btn in t:
        t = t.replace(old_btn, new_btn)
        p_pub.write_text(t, encoding="utf-8")
        print("✅ 前端：已给发布页选图按钮加上点击反馈动画，掩盖加载时的卡顿感")