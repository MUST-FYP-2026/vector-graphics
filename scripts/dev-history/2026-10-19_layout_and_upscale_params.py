import sys
import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修复 image-info-panel.tsx ====================
p1 = base / "components" / "tools" / "image-info-panel.tsx"
if p1.exists():
    t1 = p1.read_text(encoding="utf-8")

    # 1.1 替换 fetchContentLength 为 getFileSize（兜底 GET blob.size）
    old_fetch = """async function fetchContentLength(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = res.headers.get('content-length');
    if (len) return parseInt(len, 10);
  } catch {}

  try {
    const res = await fetch(url, { headers: { Range: 'bytes=0-0' } });
    const range = res.headers.get('content-range');
    if (range) {
      const parts = range.split('/');
      if (parts.length === 2) return parseInt(parts[1], 10);
    }
  } catch {}

  return null;
}"""
    new_fetch = """async function getFileSize(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = res.headers.get('content-length');
    if (len) return parseInt(len, 10);
  } catch {}

  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return blob.size;
  } catch {
    return null;
  }
}"""
    if old_fetch in t1:
        t1 = t1.replace(old_fetch, new_fetch)
        print("+ image-info-panel.tsx: 替换 fetchContentLength -> getFileSize")
    elif "fetchContentLength" in t1:
        t1 = t1.replace("fetchContentLength", "getFileSize")
        print("+ image-info-panel.tsx: 仅替换了函数名")

    # 1.2 更新 ImageInfoPanel 里的 upscale 变体
    old_upscale_mode = """      <SectionTitle>{variant === 'upscale' ? t.currentModel : t.currentMode}</SectionTitle>
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}
      <InfoRow label={variant === 'upscale' ? t.currentModel : t.mode} value={modeLabel} />
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />"""
    new_upscale_mode = """      <SectionTitle>{variant === 'upscale' ? '处理设置' : t.currentMode}</SectionTitle>
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}
      {variant === 'upscale' ? (
        <>
          <InfoRow label="模型" value={modeLabel} />
          {info && params?.model && <InfoRow label="架构" value={String(params.model)} />}
          {info && params?.model && (
             <InfoRow label="预计输出" value={`${Math.round(info.width * (String(params.model).includes('x2') ? 2 : 4))} × ${Math.round(info.height * (String(params.model).includes('x2') ? 2 : 4))}`} />
          )}
          {params?.scale && <InfoRow label="倍率" value={String(params.scale)} />}
        </>
      ) : (
        <InfoRow label={t.mode} value={modeLabel} />
      )}
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />"""
    if old_upscale_mode in t1:
        t1 = t1.replace(old_upscale_mode, new_upscale_mode)
        print("+ image-info-panel.tsx: 丰富 upscale 面板参数")

    # 1.3 更新 ResultStats 的 bitmap 变体
    old_res_bitmap = """      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />"""
    new_res_bitmap = """      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {variant === 'bitmap' && inputInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / inputInfo.width).toFixed(1)}x`} />
      )}"""
    if old_res_bitmap in t1:
        t1 = t1.replace(old_res_bitmap, new_res_bitmap)
        print("+ image-info-panel.tsx: 丰富 bitmap 结果面板参数")

    p1.write_text(t1, encoding="utf-8")


# ==================== 2. 改回上下结构 + 传入额外参数 ====================

# 2.1 image-to-svg/page.tsx
p2 = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
if p2.exists():
    t2 = p2.read_text(encoding="utf-8")
    # 把 grid md:grid-cols-2 改回 flex flex-col
    if '<div className="grid md:grid-cols-2 gap-4">' in t2:
        t2 = t2.replace('<div className="grid md:grid-cols-2 gap-4">', '<div className="flex flex-col gap-6">')
        print("+ image-to-svg/page.tsx: 结果图改回上下结构")
    p2.write_text(t2, encoding="utf-8")

# 2.2 image-upscale/page.tsx
p3 = base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
if p3.exists():
    t3 = p3.read_text(encoding="utf-8")
    # 把 grid md:grid-cols-2 改回 flex flex-col
    if '<div className="grid md:grid-cols-2 gap-4">' in t3:
        t3 = t3.replace('<div className="grid md:grid-cols-2 gap-4">', '<div className="flex flex-col gap-6">')
        print("+ image-upscale/page.tsx: 结果图改回上下结构")
    
    # 给 ImageInfoPanel 传 scale 参数
    old_info_props = """                variant="upscale"
                modeLabel={MODES[mode].label}
                estimate={MODES[mode].estimate}
                params={{ model: MODES[mode].output }}"""
    new_info_props = """                variant="upscale"
                modeLabel={MODES[mode].label}
                estimate={MODES[mode].estimate}
                params={{ model: MODES[mode].output, scale: mode === 'x2' ? '2x' : '4x' }}"""
    if old_info_props in t3:
        t3 = t3.replace(old_info_props, new_info_props)
        print("+ image-upscale/page.tsx: 补充 scale 参数")

    p3.write_text(t3, encoding="utf-8")

# 2.3 svg-to-png-panel.tsx
p4 = base / "components" / "svg-to-png-panel.tsx"
if p4.exists():
    t4 = p4.read_text(encoding="utf-8")
    # 把 grid grid-cols-2 改回 flex flex-col
    if '<div className="grid grid-cols-2 gap-5 mb-6">' in t4:
        t4 = t4.replace('<div className="grid grid-cols-2 gap-5 mb-6">', '<div className="flex flex-col gap-6 mb-6">')
        print("+ svg-to-png-panel.tsx: 结果图改回上下结构")
    p4.write_text(t4, encoding="utf-8")

print("OK: 全部完成")