from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 改造 use-generation-progress.ts ====================
p_hook = base / "hooks" / "use-generation-progress.ts"
t_hook = p_hook.read_text(encoding="utf-8")

# 替换计时器里的进度计算逻辑
old_logic = """    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p >= softCeiling) return softCeiling;
        const elapsed = Date.now() - startTimeRef.current;
        const target =
          elapsed < rampMs
            ? (elapsed / rampMs) * rampTarget
            : rampTarget +
              Math.min(
                softCeiling - rampTarget,
                ((elapsed - rampMs) / postRampMs) * (softCeiling - rampTarget)
              );
        return Math.min(softCeiling, Math.max(p, target));
      });
    }, tickMs);"""

new_logic = """    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 99.9) return 99.9;
        const elapsed = Date.now() - startTimeRef.current;
        
        if (elapsed < 5000) {
          // 前 5 秒：快速到 50%
          return Math.min(50, (elapsed / 5000) * 50);
        } else if (elapsed < 20000) {
          // 5-20 秒：从 50% 到 80%
          return 50 + ((elapsed - 5000) / 15000) * 30;
        } else if (elapsed < 60000) {
          // 20-60 秒：从 80% 到 95%
          return 80 + ((elapsed - 20000) / 40000) * 15;
        } else {
          // 超过 60 秒：每 5 秒加 0.5%，无限逼近 99%
          const extra = ((elapsed - 60000) / 5000) * 0.5;
          return Math.min(99, 95 + extra);
        }
      });
    }, 50);"""  # tick 设为 50ms 让动画更平滑

if old_logic in t_hook:
    t_hook = t_hook.replace(old_logic, new_logic)
    p_hook.write_text(t_hook, encoding="utf-8")
    print("+ use-generation-progress.ts: 已修改为无限逼近平滑算法")
else:
    print("WARN: 未找到进度条计算逻辑")


# ==================== 2. 确保完成时瞬间到 100% ====================
# 这段代码原本是：
# setProgress(100);
# await new Promise((r) => setTimeout(r, finishBufferMs));
# 我们保持不变，它会在后端返回时直接设 100。

# ==================== 3. 让进度条UI的文字反馈更专业 ====================
p_page = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")

old_text = """<p className="text-sm text-white/40 mb-4">{MODES[mode].label}模式 · 预计 {MODES[mode].estimate.replace('约 ', '')}</p>"""
new_text = """<p className="text-sm text-white/40 mb-4">
              {genProgress.progress > 90 ? "正在生成最后细节，请稍候…" : `${MODES[mode].label}模式 · 预计 ${MODES[mode].estimate.replace('约 ', '')}`}
            </p>"""
if old_text in t_page:
    t_page = t_page.replace(old_text, new_text)
    print("+ page.tsx: 增加了 >90% 时的提示文案")
else:
    # 兼容性正则
    t_page = re.sub(
        r"<p className=\"text-sm text-white/40 mb-4\">.*?</p>",
        """<p className="text-sm text-white/40 mb-4">
              {genProgress.progress > 90 ? "正在生成最后细节，请稍候…" : `${MODES[mode].label}模式 · 预计 ${MODES[mode].estimate.replace('约 ', '')}`}
            </p>""",
        t_page, count=1
    )
    print("+ page.tsx: 正则替换成功")

p_page.write_text(t_page, encoding="utf-8")
