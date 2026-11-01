import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 1. 补齐 types/api.ts 字段
p_types = base / "types" / "api.ts"
t_types = p_types.read_text(encoding="utf-8")
if "pathCount?: number" not in t_types:
    t_types = t_types.replace("""  message: string;
}""", """  message: string;
  pathCount?: number;
  nodeCount?: number;
  colorCount?: number;
  colors?: string[];
}""", 1)
    p_types.write_text(t_types, encoding="utf-8")
    print("+ types/api.ts 字段已补齐")

# 2. 重写 image-info-panel.tsx 里的 ResultStats 组件
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
text = p_panel.read_text(encoding="utf-8")

# 找到 ResultStats 的起点和终点
start_idx = text.find("export function ResultStats(")
if start_idx == -1:
    print("FAIL: 找不到 ResultStats 组件")
    exit(1)

# 找到 ResultStats 函数体外的大括号结束位置（通过找下一个 export 或者文件末尾）
next_export = text.find("export ", start_idx + 10)
if next_export == -1:
    end_idx = len(text)
else:
    end_idx = next_export

# 提取头部（Props 声明）
header_end = text.find("{", text.find("ResultStatsProps", start_idx)) + 1
header = text[start_idx:header_end]

# 新的函数体
new_body = """
  const [outputSize, setOutputSize] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const outputUrl = result
    ? ('svgUrl' in result ? result.svgUrl : result.resultUrl)
    : null;

  useEffect(() => {
    if (!outputUrl) {
      setOutputSize(null);
      return;
    }
    setLoading(true);
    let cancelled = false;
    (async () => {
      const clientMod = await import('@/lib/api/client');
      const url = clientMod.assetUrl(outputUrl);
      const size = url ? await getFileSize(url) : null;
      if (!cancelled) {
        setOutputSize(size);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [outputUrl]);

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
  const outSize = outputSize;

  if (!result) return null;

  // 因为有些字段是后端新增的，用 as any 绕过严格类型检查
  const stats = result as any;
  const hasStats = stats.pathCount !== undefined;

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
      
      {variant === 'svg' && hasStats && (
        <>
          <InfoRow label={t.colors} value={`${stats.colorCount} 色`} />
          <InfoRow label={t.pathCount} value={String(stats.pathCount)} />
          <InfoRow label={t.nodeCount} value={String(stats.nodeCount)} />
          <InfoRow label="像素总量" value={outW && outH ? `${((outW * outH) / 1000000).toFixed(2)} Mpx` : '—'} />
          <InfoRow 
            label="平均复杂度" 
            value={`${((stats.nodeCount || 0) / Math.max(1, stats.pathCount || 1)).toFixed(1)} 节点/路径`} 
          />
        </>
      )}

      {variant === 'svg' && stats.colors && stats.colors.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/5">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[11px] font-medium text-white/70 uppercase tracking-wider">调色板</span>
            <span className="text-[10px] text-white/40">{stats.colorCount} 色</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {stats.colors.map((c: string, i: number) => (
              <div 
                key={i} 
                className="w-full pt-[100%] rounded-[3px] border border-white/10 relative group cursor-pointer shadow-sm hover:scale-110 transition-transform"
                style={{ backgroundColor: c }}
                title={c}
              >
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/20 transition-colors rounded-[3px]" />
              </div>
            ))}
          </div>
        </div>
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

text = text[:start_idx] + header + new_body + text[end_idx:]
p_panel.write_text(text, encoding="utf-8")
print("OK: ResultStats 组件已完全重写")