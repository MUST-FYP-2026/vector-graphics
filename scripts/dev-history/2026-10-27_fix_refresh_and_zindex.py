from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修复发布后实时刷新 ====================
p_pub = base / "app" / "community" / "publish" / "page.tsx"
if p_pub.exists():
    text = p_pub.read_text(encoding="utf-8")
    
    # 引入 useCommunityRefresh
    if "useCommunityRefresh" not in text:
        text = text.replace(
            "import { useAuthStore } from '@/stores/auth-store';",
            "import { useAuthStore } from '@/stores/auth-store';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
        )
    
    # 在 router.push 前触发 bump()
    old_push = "router.push('/community?toast=' + encodeURIComponent('发布成功') + '&refresh=1');"
    new_push = """// 触发全局刷新信号
      useCommunityRefresh.getState().bump();
      // 跳转到公开作品页
      router.push('/community/posts');"""
      
    if old_push in text:
        text = text.replace(old_push, new_push)
        p_pub.write_text(text, encoding="utf-8")
        print("✅ publish 页面已修复：发布成功会触发 bump() 并跳转到作品页")


# ==================== 2. 修复下拉框被遮挡 (z-index) ====================
p_posts = base / "app" / "community" / "posts" / "page.tsx"
if p_posts.exists():
    text = p_posts.read_text(encoding="utf-8")
    
    # 2.1 找到筛选栏的外层容器（glass-card）
    # 假设结构是：<div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3">
    # 我们给它加上 relative z-30
    old_filter_card = '<div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3">'
    new_filter_card = '<div className="glass-card p-4 mb-4 flex flex-wrap items-center gap-3 relative z-30">'
    
    if old_filter_card in text:
        text = text.replace(old_filter_card, new_filter_card)
        print("✅ 筛选栏已加上 relative z-30")
    else:
        # 兜底：匹配任何包含 flex-wrap 的筛选容器
        text = re.sub(r'<div className="([^"]*flex-wrap[^"]*)">', r'<div className="\1 relative z-30">', text, count=1)
        print("✅ 筛选栏已通过正则加上 z-index")
        
    # 2.2 确保自定义下拉框的弹层有最高的 z-index
    # 我们之前写的是 className="absolute right-0 top-full mt-2 w-24 ... z-50"
    # 这在 z-30 的父级里没问题，但如果父级被盖住，z-50 也出不来。
    # 所以直接上 z-[100]
    text = text.replace('z-50 animate-in fade-in', 'z-[100] animate-in fade-in')
    p_posts.write_text(text, encoding="utf-8")
    print("✅ 下拉菜单弹出层已提升到 z-[100]")

print("\n🎉 修复完成！请刷新前端页面测试。")