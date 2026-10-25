from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\docs\00-project-status.md")
text = p.read_text(encoding="utf-8")

new_appendix = """

---

## 附录：2026-10-21 UI 重构与引擎性能优化

### 一、UI 重大升级
1. **侧边参数面板**：图片转 SVG、AI 放大、SVG 转 PNG 页面均接入右侧面板，支持 Sticky 吸顶、点击中间按钮收起/展开。
2. **高级参数滑杆**：移除原来的三档胶囊按钮，改为在面板内提供“标准/高精度/超高清”快捷预设 + 可拖拽的“颜色精度、图层差异、噪点过滤、曲线平滑”滑杆。
3. **结果面板扩充**：增加比例、格式、像素总量、路径密度、平均复杂度、体积变化对比等指标。
4. **重新转换**：结果页新增“重新转换 / 重新超分”按钮，一键退回到可调参状态。
5. **调色盘（已废弃）**：曾尝试提取 SVG 的 64 色网格，因大图解析导致主线程假死 170 秒，已彻底移除相关 UI 和解析逻辑。

### 二、后端与缓存修复
1. **StatsService**：修复统计总用户数、今日用户数未过滤 `deleted` 状态的问题。
2. **Admin 缓存清理**：用户/帖子/评论的封禁、删除操作，补齐了 `STATS_OVERVIEW` 的 Redis 缓存清理，保证首页数据实时刷新。
3. **限流放宽**：将 convert 接口限流从 60 次/分钟放宽至 1000 次/分钟。

### 三、Python 引擎与预处理
1. **预处理模块**：新增 `preprocessor.py`，采用 **引导滤波（Guided Filter）** 保边平滑 + LAB 空间 **K-Means 颜色量化**。
2. **智能参数联动**：若开启预处理，后端自动抬高 `layer_difference`（防碎片）和降低 `max_iterations`（防卡死），确保“保边平滑”且不牺牲主视觉质量。
3. **尺寸限制**：输入图片长边限制为 `2500px`，防止极端大图导致 CPU 跑满超时。
4. **前端开关**：UI 名称改为“引导滤波 + 颜色量化”，默认关闭。
"""
if "2026-10-21 UI 重构与引擎性能优化" not in text:
    p.write_text(text.strip() + "\n" + new_appendix, encoding="utf-8")
    print("OK: 00-project-status.md 已更新")
else:
    print("= 文档已存在，无需更新")