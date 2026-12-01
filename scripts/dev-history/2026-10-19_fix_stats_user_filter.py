from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\stats\service\StatsService.java")
text = p.read_text(encoding="utf-8")

# 1. 修复总用户数（只统计 active）
old_total = "r.setTotalUsers(userMapper.selectCount(null));"
new_total = """r.setTotalUsers(userMapper.selectCount(
                new LambdaQueryWrapper<User>().eq(User::getStatus, "active")));"""
if old_total in text:
    text = text.replace(old_total, new_total)
    print("+ 修复 totalUsers：只统计 active")

# 2. 修复今日新增用户（只统计 active）
old_today = """r.setTodayUsers(userMapper.selectCount(
                new LambdaQueryWrapper<User>().ge(User::getCreatedAt, todayStart)));"""
new_today = """r.setTodayUsers(userMapper.selectCount(
                new LambdaQueryWrapper<User>()
                        .eq(User::getStatus, "active")
                        .ge(User::getCreatedAt, todayStart)));"""
if old_today in text:
    text = text.replace(old_today, new_today)
    print("+ 修复 todayUsers：只统计 active")

# 3. 顺手把互动数据（点赞/收藏/评分）也过滤一下，如果它们依赖已删除的用户的话
# 不过通常点赞和收藏依赖的是 post 的状态，这里先不改，只改用户。

p.write_text(text, encoding="utf-8")
print("OK: StatsService 用户统计过滤已修复")