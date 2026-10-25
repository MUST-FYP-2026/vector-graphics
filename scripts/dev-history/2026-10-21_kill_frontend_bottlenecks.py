from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 1. 彻底移除调色盘的渲染（不管它有没有算完，都不渲染）
p_panel = base / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")
if "调色板" in t_panel:
    # 用正则强行移除调色板相关的 UI 块
    import re
    t_panel = re.sub(r"\{stats && stats\.colors.*?\n        \)\}", "", t_panel, flags=re.DOTALL)
    t_panel = re.sub(r"\{svgStats && svgStats\.colors.*?\n        \)\}", "", t_panel, flags=re.DOTALL)
    p_panel.write_text(t_panel, encoding="utf-8")
    print("+ 彻底移除了调色板 UI 渲染")

# 2. 禁用统计文件的 fetch（不下载，不解析，大幅降低内存占用）
p_stats = base / "components" / "tools" / "image-info-panel.tsx"
t_stats = p_stats.read_text(encoding="utf-8")
old_stats_effect = """  useEffect(() => {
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
  }, [variant, outputUrl]);"""
new_stats_effect = """  useEffect(() => {
    // 暂时禁用前端去 fetch 和解析 SVG 文件，防止几十 MB 的内容卡死浏览器
    setSvgStats(null);
    setLoading(false);
  }, [variant, outputUrl]);"""
if old_stats_effect in t_stats:
    t_stats = t_stats.replace(old_stats_effect, new_stats_effect)
    p_stats.write_text(t_stats, encoding="utf-8")
    print("+ 禁用了统计文件的自动下载解析，防止卡死")
