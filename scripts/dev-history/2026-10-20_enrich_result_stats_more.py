from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 找到 ResultStats 里渲染“输入”和“输出”的代码
old_ui = """      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={effectiveInfo ? `${effectiveInfo.width} × ${effectiveInfo.height}` : '—'} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />

      <SectionTitle>{t.output}</SectionTitle>
      {loading && (
        <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />
      )}
      <InfoRow
        label={t.dimensions}
        value={outW && outH ? `${outW} × ${outH}` : '—'}
      />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      
      {variant === 'svg' && svgStats && (
        <>
          <InfoRow label={t.colors} value={`${svgStats.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(svgStats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(svgStats.nodeCount)} />
          <InfoRow 
            label="平均复杂度" 
            value={`${(svgStats.nodeCount / Math.max(1, svgStats.pathCount)).toFixed(1)} 节点/路径`} 
          />
        </>
      )}"""

new_ui = """      <SectionTitle>{t.input}</SectionTitle>
      <InfoRow label={t.dimensions} value={effectiveInfo ? `${effectiveInfo.width} × ${effectiveInfo.height}` : '—'} />
      <InfoRow label="比例" value={effectiveInfo ? `${(effectiveInfo.width / effectiveInfo.height).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={file?.name.split('.').pop()?.toUpperCase() || '—'} />
      <InfoRow label={t.size} value={inputSize > 0 ? formatBytes(inputSize) : '—'} />

      <SectionTitle>{t.output}</SectionTitle>
      {loading && (
        <InfoRow label={t.parsing} value={<Loader2 className="w-3 h-3 animate-spin text-[#f9cf00]" />} />
      )}
      <InfoRow
        label={t.dimensions}
        value={outW && outH ? `${outW} × ${outH}` : '—'}
      />
      <InfoRow label="比例" value={outW && outH ? `${(outW / outH).toFixed(2)} : 1` : '—'} />
      <InfoRow label="格式" value={variant === 'svg' ? 'SVG' : 'PNG'} />
      <InfoRow label={t.size} value={outSize ? formatBytes(outSize) : '—'} />
      
      {variant === 'svg' && svgStats && (
        <>
          <InfoRow label={t.colors} value={`${svgStats.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(svgStats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(svgStats.nodeCount)} />
          <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
          <InfoRow 
            label="平均复杂度" 
            value={`${(svgStats.nodeCount / Math.max(1, svgStats.pathCount)).toFixed(1)} 节点/路径`} 
          />
          <InfoRow 
            label="路径密度" 
            value={outW && outH ? `${(svgStats.pathCount / ((outW * outH) / 1000000)).toFixed(1)} 路径/Mpx` : '—'} 
          />
        </>
      )}"""

if old_ui in text:
    text = text.replace(old_ui, new_ui)
    p.write_text(text, encoding="utf-8")
    print("OK: 输出参数已大幅扩充（加入了比例、格式、像素总量、路径密度等）")
else:
    print("WARN: 未找到目标 UI 代码，请手动检查 image-info-panel.tsx")