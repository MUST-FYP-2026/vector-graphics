import re
from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 找到 ResultStats 函数的开始，一直到文件末尾（因为它是最后一个导出的组件）
pattern = r"(export function ResultStats\([\s\S]*?\{)([\s\S]*)$"
match = re.search(pattern, text)

if not match:
    print("FAIL: 找不到 ResultStats 组件")
    exit(1)

header = match.group(1) # 保留函数签名和前括号
old_body = match.group(2) # 旧的主体

# 新的主体代码（包含完整参数）
new_body = """
  const [svgStats, setSvgStats] = useState<SvgStatsLocal | null>(null);
  const [bitmapSize, setBitmapSize] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const outputUrl = result
    ? ('svgUrl' in result ? result.svgUrl : result.resultUrl)
    : null;

  // SVG 分支：fetch 文本 + 解析
  useEffect(() => {
    if (variant !== 'svg' || !outputUrl) {
      setSvgStats(null);
      return;
    }
    setLoading(true);
    let cancelled = false;
    (async () => {
      try {
        const [statsMod, clientMod] = await Promise.all([
          import('@/lib/utils/svg-stats'),
          import('@/lib/api/client'),
        ]);
        const url = clientMod.assetUrl(outputUrl);
        if (!url) throw new Error('URL 无效');
        const stats = await statsMod.readSvgStats(url);
        if (!cancelled) setSvgStats(stats as SvgStatsLocal);
      } catch {
        if (!cancelled) setSvgStats(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [variant, outputUrl]);

  // 位图分支：HEAD 拿 Content-Length
  useEffect(() => {
    if (variant !== 'bitmap' || !outputUrl) {
      setBitmapSize(null);
      return;
    }
    setLoading(true);
    let cancelled = false;
    (async () => {
      const clientMod = await import('@/lib/api/client');
      const url = clientMod.assetUrl(outputUrl);
      const size = url ? await getFileSize(url) : null;
      if (!cancelled) {
        setBitmapSize(size);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [variant, outputUrl]);

  const [fetchedInfo, setFetchedInfo] = useState<ImageInfo | null>(null);

  useEffect(() => {
    if (!inputInfo && file) {
      readImageInfo(file).then(setFetchedInfo).catch(() => {});
    }
  }, [file, inputInfo]);

  const effectiveInfo = inputInfo || fetchedInfo;
  const inputSize = effectiveInfo?.fileSize ?? file?.size ?? 0;
  const outW = result?.width ?? null;
  const outH = result?.height ?? null;
  const outSize =
    variant === 'svg' ? (svgStats?.fileSize ?? null) : bitmapSize;

  if (!result) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.input}</SectionTitle>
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
      )}
    </PanelShell>
  );
}
"""

# 重新拼接
text = text[:match.start()] + header + new_body
p.write_text(text, encoding="utf-8")
print("OK: ResultStats 面板已完全重写")