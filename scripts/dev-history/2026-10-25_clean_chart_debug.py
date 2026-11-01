from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\stats-banner.tsx")
text = p.read_text(encoding="utf-8")

# 1. 删掉那个强行插入的红字/黑底调试框
text = re.sub(r"\{?/\*\s*DEBUG-STATS-DATA\s*\*/\}?\s*<div[^>]*>.*?DEBUG.*?<\/div>", "", text, flags=re.DOTALL)
text = re.sub(r"<div[^>]*DEBUG.*?<\/div>", "", text, flags=re.DOTALL)
# 兼容直接渲染字面量的情况
text = text.replace("DEBUG JSON: {JSON.stringify({c:stats?.last7DaysConvert, u:stats?.last7DaysUpscale})}", "")
text = text.replace("DEBUG: {JSON.stringify({ last7DaysConvert: stats?.last7DaysConvert, last7DaysUpscale: stats?.last7DaysUpscale })}", "")

# 2. 确保 LineChart 的取数逻辑无误
# 确保依赖的是 stats 对象，而不是解构后的 undefined
text = text.replace(
    "const dataConvert = mode === 'day' ? (stats.last7DaysConvert || []) : (stats.lastMonthsConvert || []);",
    "const dataConvert = mode === 'day' ? (stats?.last7DaysConvert ?? []) : (stats?.lastMonthsConvert ?? []);"
)
text = text.replace(
    "const dataUpscale = mode === 'day' ? (stats.last7DaysUpscale || []) : (stats.lastMonthsUpscale || []);",
    "const dataUpscale = mode === 'day' ? (stats?.last7DaysUpscale ?? []) : (stats?.lastMonthsUpscale ?? []);"
)

p.write_text(text, encoding="utf-8")
print("✅ 已清理调试框，并加固了图表取数逻辑")