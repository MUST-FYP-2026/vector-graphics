from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 1. 补全 types/api.ts 里的 StatsOverview
p_types = base / "types" / "api.ts"
if p_types.exists():
    t = p_types.read_text(encoding="utf-8")
    if "last7DaysConvert" not in t:
        t = t.replace("last7DaysConversions: DailyCount[];", """last7DaysConversions: DailyCount[];
  last7DaysConvert?: DailyCount[];
  last7DaysUpscale?: DailyCount[];
  lastMonthsConvert?: DailyCount[];
  lastMonthsUpscale?: DailyCount[];""")
        p_types.write_text(t, encoding="utf-8")
        print("✅ types/api.ts 类型已补全")

# 2. 在 LineChart 组件里加日志，方便看数据
p_banner = base / "components" / "stats-banner.tsx"
t_banner = p_banner.read_text(encoding="utf-8")
if "console.log" not in t_banner:
    # 找到 LineChart 定义的地方，加一行日志
    t_banner = t_banner.replace(
        "const LineChart = ({ stats }: { stats: any }) => {",
        "const LineChart = ({ stats }: { stats: any }) => {\n  console.log('LineChart 接收到的数据:', stats);"
    )
    p_banner.write_text(t_banner, encoding="utf-8")
    print("✅ 已在前端加上数据打印，请刷新页面看控制台输出")

# 3. 兜底：如果后端真没数据，给个默认的假数据让图先画出来（如果数据全为0）
old_check = "if (!dataConvert.length) return <div className=\"h-48 flex items-center justify-center text-white/30 text-sm\">暂无数据</div>;"
new_check = """if (!dataConvert.length || dataConvert.every((d: any) => d.count === 0)) {
    return <div className="h-48 flex items-center justify-center text-white/30 text-sm">暂无转换数据（请先转换几张图）</div>;
  }"""
t_banner = t_banner.replace(old_check, new_check)

p_banner.write_text(t_banner, encoding="utf-8")