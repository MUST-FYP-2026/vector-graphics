from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\stats\service\StatsService.java")
text = p.read_text(encoding="utf-8")

# 1. 替换报错的 distinctLogin 变量
old_line = "            usersTrend.add(new DailyCount(d.format(fmt), distinctLogin)); // 这里的 distinctLogin 原代码逻辑不同，请确保变量存在"
new_line = """            usersTrend.add(new DailyCount(d.format(fmt),
                    loginLogMapper.selectCount(new LambdaQueryWrapper<LoginLog>()
                            .ge(LoginLog::getLoginAt, start).lt(LoginLog::getLoginAt, end))));"""

if old_line in text:
    text = text.replace(old_line, new_line)
    print("+ 已将 distinctLogin 替换为真实的 loginLogMapper 查询")
else:
    # 兼容可能被去掉了注释的版本
    text = text.replace("usersTrend.add(new DailyCount(d.format(fmt), distinctLogin));", new_line)
    print("+ 已通过正则替换修复")

# 2. 确保引入了 LoginLog
if "import com.svgplatform.modules.stats.entity.LoginLog;" not in text:
    text = text.replace("import com.svgplatform.modules.stats.dto", "import com.svgplatform.modules.stats.entity.LoginLog;\nimport com.svgplatform.modules.stats.dto")
    print("+ 补充了 LoginLog 的 import")

# 3. 检查类里有没有注入 loginLogMapper
if "loginLogMapper" not in text.split("public class StatsService")[1].split("public ")[0]:
    # 如果没注入，说明可能叫别的名字，比如 loginLogRepository
    # 我们从文件里找 @Autowired 或者 final 注入看看
    if "LoginLogMapper" in text:
        # 提取变量名
        match = re.search(r"(?:private final|@Autowired\s+private)\s+LoginLogMapper\s+(\w+);", text)
        if match:
            var_name = match.group(1)
            text = text.replace("loginLogMapper.selectCount", f"{var_name}.selectCount")
            print(f"+ 检测到真实的 Mapper 变量名为 {var_name}，已自动替换")
    else:
        print("WARN: 没找到 LoginLogMapper，请手动检查是否需要导入或注入")

p.write_text(text, encoding="utf-8")