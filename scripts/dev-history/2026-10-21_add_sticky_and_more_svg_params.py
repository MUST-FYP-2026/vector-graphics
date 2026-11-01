import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修改 image-info-panel.tsx ====================
p1 = base / "components" / "tools" / "image-info-panel.tsx"
t1 = p1.read_text(encoding="utf-8")

# 移除 PanelShell 自带的 sticky，防止与外层冲突
t1 = t1.replace(
    '<div className="glass-card rounded-2xl p-4 md:sticky md:top-20">{children}</div>',
    '<div className="glass-card rounded-2xl p-4">{children}</div>'
)

# 补充 SvgInfoPanel 参数
old_svg_info = """      <SectionTitle>{t.image}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} icon={<Ruler className="w-3 h-3" />} />
      <InfoRow label={t.ratio} value={aspect} />

      {stats && (
        <>
          <SectionTitle>{t.svgStructure}</SectionTitle>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} icon={<Palette className="w-3 h-3" />} />
        </>
      )}"""
new_svg_info = """      <SectionTitle>{t.image}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} icon={<Ruler className="w-3 h-3" />} />
      <InfoRow label="比例" value={aspect} />
      <InfoRow label="像素总量" value={`${((source.width * source.height) / 1000000).toFixed(2)} Mpx`} />

      {stats && (
        <>
          <SectionTitle>{t.svgStructure}</SectionTitle>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} icon={<Palette className="w-3 h-3" />} />
        </>
      )}"""
if old_svg_info in t1:
    t1 = t1.replace(old_svg_info, new_svg_info)

# 补充 SvgResultStats 参数
old_svg_res = """      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />
      {stats && (
        <>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} />
        </>
      )}

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.dimensions} value={outW && outH ? `${outW} × ${outH}` : '—'} />
      <InfoRow label={t.size} value={pngSize ? formatBytes(pngSize) : '—'} />

      <SectionTitle>{t.process}</SectionTitle>
      <InfoRow label={t.scale} value={scaleLabel} />

      {inputSize > 0 && pngSize && pngSize > 0 && (
        <div className="mt-3 pt-3 border-t border-white/5 text-[11px] text-white/40 text-center">
          {formatBytes(inputSize)} → {formatBytes(pngSize)}{' '}
          ({pngSize < inputSize ? '↓' : '↑'}
          {Math.round(Math.abs(1 - pngSize / inputSize) * 100)}%)
        </div>
      )}"""
new_svg_res = """      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} />
      <InfoRow label="比例" value={`${(source.width / source.height).toFixed(2)} : 1`} />
      <InfoRow label="格式" value="SVG" />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />
      {stats && (
        <>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} />
          <InfoRow label="平均复杂度" value={`${(stats.nodeCount / Math.max(1, stats.pathCount)).toFixed(1)} 节点/路径`} />
        </>
      )}

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.dimensions} value={outW && outH ? `${outW} × ${outH}` : '—'} />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value="PNG" />
      <InfoRow label={t.size} value={pngSize ? formatBytes(pngSize) : '—'} />
      <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />

      <SectionTitle>{t.process}</SectionTitle>
      <InfoRow label={t.scale} value={scaleLabel} />

      {inputSize > 0 && pngSize && pngSize > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="text-xs text-white/70 mb-1 flex justify-between">
            <span>体积变化</span>
            <span className={`font-bold ${pngSize < inputSize ? 'text-emerald-400' : 'text-amber-400'}`}>
              {pngSize < inputSize ? '↓' : '↑'}{Math.round(Math.abs(1 - pngSize / inputSize) * 100)}%
            </span>
          </div>
          <div className="text-[11px] text-white/50 text-right">
            {formatBytes(inputSize)} → <span className="text-white font-medium">{formatBytes(pngSize)}</span>
          </div>
        </div>
      )}"""
if old_svg_res in t1:
    t1 = t1.replace(old_svg_res, new_svg_res)
    print("+ image-info-panel.tsx: 补充了 SVG 转 PNG 的丰富参数")
else:
    print("WARN: 没找到 SvgResultStats 的渲染代码")

p1.write_text(t1, encoding="utf-8")


# ==================== 2. 给三个文件的右侧外栏加上 sticky ====================

# 2.1 image-to-svg/page.tsx
p2 = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t2 = p2.read_text(encoding="utf-8")
# 针对 ResultStats 的外层
t2 = t2.replace(
    '<div className="w-full lg:w-[300px] shrink-0 relative">',
    '<div className="w-full lg:w-[300px] shrink-0 relative lg:sticky lg:top-24"'
)
# 针对 ImageInfoPanel 的外层（如果有的话，通常它也是）
t2 = t2.replace(
    '<div className="w-full lg:w-[300px] shrink-0">',
    '<div className="w-full lg:w-[300px] shrink-0 lg:sticky lg:top-24">'
)
p2.write_text(t2, encoding="utf-8")
print("+ page.tsx: 注入了 sticky 布局")

# 2.2 image-upscale/page.tsx
p3 = base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
t3 = p3.read_text(encoding="utf-8")
t3 = t3.replace(
    '<div className="w-full lg:w-[300px] shrink-0 relative">',
    '<div className="w-full lg:w-[300px] shrink-0 relative lg:sticky lg:top-24"'
)
t3 = t3.replace(
    '<div className="w-full lg:w-[300px] shrink-0">',
    '<div className="w-full lg:w-[300px] shrink-0 lg:sticky lg:top-24">'
)
p3.write_text(t3, encoding="utf-8")
print("+ image-upscale/page.tsx: 注入了 sticky 布局")

# 2.3 svg-to-png-panel.tsx
p4 = base / "components" / "svg-to-png-panel.tsx"
t4 = p4.read_text(encoding="utf-8")
t4 = t4.replace(
    '<div className="w-full lg:w-[300px] shrink-0 relative">',
    '<div className="w-full lg:w-[300px] shrink-0 relative lg:sticky lg:top-24"'
)
p4.write_text(t4, encoding="utf-8")
print("+ svg-to-png-panel.tsx: 注入了 sticky 布局")
