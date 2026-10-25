from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 1. 找到 ResultStats 的结尾，把后面残破的代码全切掉
marker = "export function ResultStats("
start_idx = text.find(marker)
if start_idx == -1:
    print("FAIL: 找不到 ResultStats")
    exit(1)

end_idx = text.find("</PanelShell>\n  );\n}", start_idx)
if end_idx != -1:
    end_idx += len("</PanelShell>\n  );\n}")
    text = text[:end_idx] + "\n\n"

# 2. 重新追加完整的 SvgInfoPanel 和 SvgResultStats 组件
rest_code = """interface SvgSourceLike {
  name: string;
  content: string;
  width: number;
  height: number;
}

interface SvgInfoPanelProps {
  source: SvgSourceLike | null;
  fileSize: number;
  scaleLabel: string;
  estimate: string;
}

/**
 * SVG→PNG 阶段 1（上传后）的参数面板。
 * 输入是 SVG，不读 canvas 颜色，改用 quickSvgStats 正则统计。
 */
export function SvgInfoPanel({ source, fileSize, scaleLabel, estimate }: SvgInfoPanelProps) {
  const stats = useMemo(() => {
    if (!source) return null;
    return quickSvgStats(source.content);
  }, [source]);

  if (!source) return null;

  const aspect = source.width && source.height
    ? (source.width / source.height).toFixed(2) + ' : 1'
    : '—';

  return (
    <PanelShell>
      <SectionTitle>{t.file}</SectionTitle>
      <InfoRow label={t.name} value={source.name} icon={<FileText className="w-3 h-3" />} />
      <InfoRow label={t.size} value={fileSize > 0 ? formatBytes(fileSize) : '—'} />
      <InfoRow label={t.format} value="SVG" />

      <SectionTitle>{t.image}</SectionTitle>
      <InfoRow label={t.dimensions} value={`${source.width} × ${source.height}`} icon={<Ruler className="w-3 h-3" />} />
      <InfoRow label={t.ratio} value={aspect} />

      {stats && (
        <>
          <SectionTitle>{t.svgStructure}</SectionTitle>
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} icon={<Palette className="w-3 h-3" />} />
        </>
      )}

      <SectionTitle>{t.output}</SectionTitle>
      <InfoRow label={t.scale} value={scaleLabel} icon={<Layers className="w-3 h-3" />} />
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
    </PanelShell>
  );
}

interface SvgResultStatsProps {
  outW: number | null;
  outH: number | null;
  pngUrl: string | null;
  source: SvgSourceLike | null;
  inputSize: number;
  scaleLabel: string;
}

/**
 * SVG→PNG 阶段 3（结果）的参数面板。
 * 输出大小通过 fetch(blobUrl).blob().size 拿（本地 blob 瞬间返回）。
 */
export function SvgResultStats({ outW, outH, pngUrl, source, inputSize, scaleLabel }: SvgResultStatsProps) {
  const [pngSize, setPngSize] = useState<number | null>(null);

  const stats = useMemo(() => {
    if (!source) return null;
    return quickSvgStats(source.content);
  }, [source]);

  useEffect(() => {
    if (!pngUrl) {
      setPngSize(null);
      return;
    }
    let cancelled = false;
    fetch(pngUrl)
      .then((r) => r.blob())
      .then((b) => { if (!cancelled) setPngSize(b.size); })
      .catch(() => { if (!cancelled) setPngSize(null); });
    return () => { cancelled = true; };
  }, [pngUrl]);

  if (!source) return null;

  return (
    <PanelShell>
      <SectionTitle>{t.input}</SectionTitle>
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
      )}
    </PanelShell>
  );
}
"""
text += rest_code
p.write_text(text, encoding="utf-8")
print("OK: 被误删的 SvgInfoPanel 和 SvgResultStats 已彻底修复")