import re
from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\image-viewer.tsx")
text = p.read_text(encoding="utf-8")

# 1. 增加 maxRasterizedScaleRef 记录最高渲染倍率
if "const maxRasterizedScaleRef = useRef(1);" not in text:
    text = text.replace(
        "  // ============ 初始化标记 ============\n  const initDoneRef = useRef(false);",
        "  // ============ 初始化标记 ============\n  const initDoneRef = useRef(false);\n\n  // ============ 记录已渲染的最高清晰度（避免缩小时重复渲染） ============\n  const maxRasterizedScaleRef = useRef(1);"
    )
    print("+ 添加 maxRasterizedScaleRef")

# 2. 修改 settle 逻辑，仅在放大时重绘
old_settle = """  const settle = useCallback(() => {
    const stage = getStage();
    const buffer = getBuffer();
    if (!stage || !buffer) return;

    const s = scaleRef.current;
    const p = posRef.current;"""
new_settle = """  const settle = useCallback(() => {
    const stage = getStage();
    const buffer = getBuffer();
    if (!stage || !buffer) return;

    const s = scaleRef.current;

    // 核心优化：如果当前缩放倍率 <= 已渲染的最高倍率，跳过重绘，直接复用高清缓存
    if (s <= maxRasterizedScaleRef.current + 0.01) {
      return;
    }

    const p = posRef.current;"""
if old_settle in text:
    text = text.replace(old_settle, new_settle)
    print("+ 更新 settle 判断逻辑")

# 3. 渲染成功后更新 maxRasterizedScaleRef
old_rasterize_ok = """    const ok = rasterizeTo(buffer, s);
    if (!ok) return;

    // buffer 位置与 stage 视觉对齐"""
new_rasterize_ok = """    const ok = rasterizeTo(buffer, s);
    if (!ok) return;
    maxRasterizedScaleRef.current = s; // 记录新的最高倍率

    // buffer 位置与 stage 视觉对齐"""
if old_rasterize_ok in text:
    text = text.replace(old_rasterize_ok, new_rasterize_ok)
    print("+ 更新渲染记录")

# 4. 初始化加载图片时重置最高倍率
old_init = """      baseSizeRef.current = { w, h };

      // 初始化 stage"""
new_init = """      baseSizeRef.current = { w, h };
      maxRasterizedScaleRef.current = 1;

      // 初始化 stage"""
if old_init in text:
    text = text.replace(old_init, new_init)
    print("+ 图片加载时重置缓存标记")

p.write_text(text, encoding="utf-8")
print("OK: image-viewer.tsx 已修复")