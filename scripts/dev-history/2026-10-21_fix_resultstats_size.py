from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 找到 ResultStats 里的逻辑，统一获取大小
old_logic = """  const [svgStats, setSvgStats] = useState<SvgStatsLocal | null>(null);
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
  }, [variant, outputUrl]);"""

new_logic = """  const [outputSize, setOutputSize] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const outputUrl = result
    ? ('svgUrl' in result ? result.svgUrl : result.resultUrl)
    : null;

  // 统一获取输出文件大小（不管是 SVG 还是 PNG，只拿大小不解析内容）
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
  }, [outputUrl]);"""

if old_logic in text:
    text = text.replace(old_logic, new_logic)
    print("+ 统一了文件大小获取逻辑")
else:
    # 兼容可能存在细微差异的旧逻辑
    text = re.sub(r"  const \[svgStats, setSvgStats\].*?\}, \[variant, outputUrl\]\);", new_logic, text, flags=re.DOTALL)
    print("+ 通过正则统一了文件大小获取逻辑")

# 替换底部的 outSize
old_outsize = """  const outW = result?.width ?? null;
  const outH = result?.height ?? null;
  const outSize =
    variant === 'svg' ? (svgStats?.fileSize ?? null) : bitmapSize;"""
new_outsize = """  const outW = result?.width ?? null;
  const outH = result?.height ?? null;
  const outSize = outputSize;"""

if old_outsize in text:
    text = text.replace(old_outsize, new_outsize)
    print("+ 修复了 outSize 的引用")

# 清理其他可能的 svgStats 引用（防止有漏网之鱼）
text = text.replace("svgStats?.colors", "result?.colors")
text = text.replace("svgStats?.pathCount", "result?.pathCount")
text = text.replace("svgStats?.nodeCount", "result?.nodeCount")
text = text.replace("svgStats?.colorCount", "result?.colorCount")

p.write_text(text, encoding="utf-8")
print("OK: image-info-panel.tsx 报错已修复")