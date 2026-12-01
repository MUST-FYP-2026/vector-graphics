from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端：清理 SEARCH_RESULT 缓存 ====================
p_svc = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "community" / "service" / "PostService.java"
if p_svc.exists():
    t = p_svc.read_text(encoding="utf-8")
    # 找到 create 方法上的 CacheEvict，把 SEARCH_RESULT 加进去
    old_evict = '@CacheEvict(value = { "tags", CacheNames.POST_LIST }, allEntries = true)'
    new_evict = '@CacheEvict(value = { "tags", CacheNames.POST_LIST, CacheNames.SEARCH_RESULT }, allEntries = true)'
    if old_evict in t:
        t = t.replace(old_evict, new_evict)
        p_svc.write_text(t, encoding="utf-8")
        print("✅ 后端：已在发布作品时补充清除 SEARCH_RESULT 缓存")
    else:
        print("⚠️ 后端：没找到目标注解，请手动检查")

# ==================== 2. 前端 posts 页面：修复下拉框遮挡 ====================
p_posts = base / "frontend" / "src" / "app" / "community" / "posts" / "page.tsx"
if p_posts.exists():
    t = p_posts.read_text(encoding="utf-8")
    # 给 glass-card 加上 relative z-30
    old_card = '<div className="glass-card p-4 mb-6">'
    new_card = '<div className="glass-card p-4 mb-6 relative z-30">'
    if old_card in t:
        t = t.replace(old_card, new_card)
        p_posts.write_text(t, encoding="utf-8")
        print("✅ 前端 posts：已给筛选栏父级加上 relative z-30")

# ==================== 3. 前端 publish 页面：修复选图卡顿 ====================
p_pub = base / "frontend" / "src" / "app" / "community" / "publish" / "page.tsx"
if p_pub.exists():
    t = p_pub.read_text(encoding="utf-8")
    # 找到渲染 img 的那行，加上 loading="lazy" 和 object-cover
    # 原代码：<img src={thumb} alt={f.name} className="w-full h-full object-cover" />
    # 我们加上 loading 并优化尺寸
    if "<img" in t and "loading=\"lazy\"" not in t:
        t = re.sub(
            r'<img([^>]+src=\{thumb\}[^>]+)>',
            r'<img\1 loading="lazy" decoding="async">',
            t
        )
        p_pub.write_text(t, encoding="utf-8")
        print("✅ 前端 publish：文件列表图片已加入懒加载，解决选图卡顿")
        
    # 如果用了自定义缩略图组件，那就不用管。如果是原生 img，上面就修好了。

print("\n🎉 修复完成！请重启后端，刷新前端测试。")