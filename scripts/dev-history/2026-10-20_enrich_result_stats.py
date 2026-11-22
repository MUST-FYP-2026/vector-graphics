from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 找到 ResultStats 里渲染“输出”和“处理”的部分
old_ui = """      <SectionTitle>{t.output}</SectionTitle>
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
          <InfoRow label={t.pathCount} value={String(svgStats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(svgStats.nodeCount)} />
          <InfoRow label={t.colors} value={`${svgStats.colorCount} 色`} />
        </>
      )}

      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {variant === 'bitmap' && effectiveInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / effectiveInfo.width).toFixed(1)}x`} />
      )}

      {inputSize > 0 && outSize && outSize > 0 && (
        <div className="mt-3 pt-3 border-t border-white/5 text-[11px] text-white/40 text-center">
          {formatBytes(inputSize)} → {formatBytes(outSize)}{' '}
          ({outSize < inputSize ? '↓' : '↑'}
          {Math.round(Math.abs(1 - outSize / inputSize) * 100)}%)
        </div>
      )}"""

new_ui = """      <SectionTitle>{t.output}</SectionTitle>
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
      )}

      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {variant === 'bitmap' && effectiveInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / effectiveInfo.width).toFixed(1)}x`} />
      )}

      {inputSize > 0 && outSize && outSize > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="text-xs text-white/70 mb-1 flex justify-between">
            <span>体积变化</span>
            <span className={`font-bold ${outSize < inputSize ? 'text-emerald-400' : 'text-amber-400'}`}>
              {outSize < inputSize ? '↓' : '↑'}{Math.round(Math.abs(1 - outSize / inputSize) * 100)}%
            </span>
          </div>
          <div className="text-[11px] text-white/50 text-right">
            {formatBytes(inputSize)} → <span className="text-white font-medium">{formatBytes(outSize)}</span>
          </div>
        </div>
      )}"""

if old_ui in text:
    text = text.replace(old_ui, new_ui)
    p.write_text(text, encoding="utf-8")
    print("OK: 输出参数已丰富，体积变化已美化")
else:
    print("WARN: 未找到目标 UI 代码，可能格式有变")