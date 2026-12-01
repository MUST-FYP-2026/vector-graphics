from pathlib import Path
import subprocess

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")
doc_path = base / "docs" / "00-project-status.md"

# 1. 追加 MD 文档
appendix = '''

---

## 附录：2026-10-26 折线图重构与 UI 细节优化

### 一、 首页统计图表重构
1. **折线图替代柱状图**：纯手写 SVG 实现，抛弃第三方库，大幅降低打包体积。
2. **多维数据接入**：支持“图片转 SVG”、“AI 放大”、“SVG 转 PNG”三类数据的按日/按月统计。
3. **平滑动画**：通过 CSS `stroke-dashoffset` 实现先淡入节点，再生长连线的丝滑效果。
4. **悬浮提示（Tooltip）**：鼠标悬停在节点时，弹出黑色小框显示具体日期与数值，并自动防边缘裁切。
5. **高亮配色**：采用小鸡黄（`#FFEE00`）、霓虹天蓝（`#00E5FF`）、极光亮绿（`#00FF7F`）提升视觉冲击力。

### 二、 社区与管理后台优化
1. **双公告卡片自定义**：管理后台新增“欢迎卡片”背景设置，支持颜色、背景图、透明度的单独调节，并实现双栏实时预览。
2. **图片裁剪修复**：修复了后台背景图裁剪组件黑屏、`ImageCropper` 属性传错的问题。
3. **毛玻璃特效**：社区首页入口卡片加入 `backdrop-blur` 效果，提升 UI 质感。

### 三、 细节与性能修复
1. **自适应网格与图片留白**：我的文件页面恢复动态滑块控制，默认 320px 宽度，图片加入 `p-4` 内边距与深色底板。
2. **悬停卡顿修复**：移除了转换结果页图片悬停时的半透明遮罩（`group-hover:bg-black/30`），消除大图重绘带来的假死感。
3. **分类过滤修复**：修复了 Admin 端统计过滤已被删除用户的遗留问题。

### 四、 Git 分支策略调整
- 根据开发规范，后续代码将推送到 **`znyh`** 分支，不再直接推送到 `main`，确保主分支的稳定性。
'''

if "2026-10-26 折线图重构与 UI 细节优化" not in doc_path.read_text(encoding="utf-8"):
    with open(doc_path, "a", encoding="utf-8") as f:
        f.write(appendix)
    print("✅ 00-project-status.md 已成功更新！")

# 2. 切换并推送到 znyh 分支
print("\n===== 切换至 znyh 分支 =====")
# 尝试切换到 znyh，如果不存在则新建
subprocess.run("git checkout znyh 2>/dev/null || git checkout -b znyh", shell=True, cwd=base)
# 如果之前在 main 有未提交的改动，它们会自动带到新分支

print("\n===== 提交代码与文档 =====")
subprocess.run("git add backend frontend vectorizer", shell=True, cwd=base)
# 强制添加 docs 文件（因为它在本地 exclude 中，默认不会被 add）
subprocess.run("git add -f docs/00-project-status.md", shell=True, cwd=base)

subprocess.run('git commit -m "feat: 首页折线图重构(日/月切换+悬浮提示) + 后台双公告动态背景 + UI细节与性能优化"', shell=True, cwd=base)

print("\n===== 推送到个人仓库(znyh) =====")
subprocess.run("git push origin znyh", shell=True, cwd=base)

# 可选：推送到组织仓库
# subprocess.run("git push org znyh", shell=True, cwd=base)