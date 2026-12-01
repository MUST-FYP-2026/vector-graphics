import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\admin\service")

# 1. AdminPostService：已有的 CacheEvict 里加上 STATS_OVERVIEW
p_post = base / "AdminPostService.java"
if p_post.exists():
    t = p_post.read_text(encoding="utf-8")
    old_evict = '@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking" }, allEntries = true)'
    new_evict = '@CacheEvict(value = { CacheNames.POST_LIST, CacheNames.POST_DETAIL, "ranking", CacheNames.STATS_OVERVIEW }, allEntries = true)'
    if old_evict in t:
        t = t.replace(old_evict, new_evict)
        print("+ AdminPostService: 补全 STATS_OVERVIEW 清理")
    p_post.write_text(t, encoding="utf-8")

# 2. AdminUserService：给 deleteUser 加 CacheEvict
p_user = base / "AdminUserService.java"
if p_user.exists():
    t = p_user.read_text(encoding="utf-8")
    # 补 import
    if "import org.springframework.cache.annotation.CacheEvict;" not in t:
        t = t.replace("import org.springframework.stereotype.Service;", "import org.springframework.stereotype.Service;\nimport org.springframework.cache.annotation.CacheEvict;")
    # 加注解
    old_user = '    @org.springframework.transaction.annotation.Transactional\n    public void deleteUser('
    new_user = '    @org.springframework.transaction.annotation.Transactional\n    @CacheEvict(value = CacheNames.STATS_OVERVIEW, allEntries = true)\n    public void deleteUser('
    if old_user in t and "@CacheEvict(value = CacheNames.STATS_OVERVIEW" not in t.split("public void deleteUser(")[0]:
        t = t.replace(old_user, new_user)
        print("+ AdminUserService: deleteUser 加入 STATS_OVERVIEW 清理")
    p_user.write_text(t, encoding="utf-8")

# 3. AdminCommentService：给 updateStatus 和 delete 加 CacheEvict
p_comment = base / "AdminCommentService.java"
if p_comment.exists():
    t = p_comment.read_text(encoding="utf-8")
    if "import org.springframework.cache.annotation.CacheEvict;" not in t:
        t = t.replace("import org.springframework.stereotype.Service;", "import org.springframework.stereotype.Service;\nimport org.springframework.cache.annotation.CacheEvict;")

    # updateStatus
    old_update = '    @Transactional\n    public void updateStatus('
    new_update = '    @Transactional\n    @CacheEvict(value = CacheNames.STATS_OVERVIEW, allEntries = true)\n    public void updateStatus('
    if old_update in t:
        t = t.replace(old_update, new_update)

    # delete
    old_delete = '    @Transactional\n    public void delete('
    new_delete = '    @Transactional\n    @CacheEvict(value = CacheNames.STATS_OVERVIEW, allEntries = true)\n    public void delete('
    if old_delete in t:
        t = t.replace(old_delete, new_delete)
        
    print("+ AdminCommentService: updateStatus / delete 加入 STATS_OVERVIEW 清理")
    p_comment.write_text(t, encoding="utf-8")

print("OK: 所有后台管理端的统计缓存清理已修复")