import sys
import re
from pathlib import Path

root = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")
nl = "\n"

def process_file(path, replacements, imports=None, state_hook=None):
    if not path.exists():
        print(f"FAIL: {path.name} 不存在"); sys.exit(1)
    
    text = path.read_text(encoding="utf-8")
    backup = path.with_suffix(path.suffix + ".bak-20261018")
    if not backup.exists():
        backup.write_text(text, encoding="utf-8")

    # 1) 替换 imports
    if imports:
        old, new = imports
        if old in text:
            text = text.replace(old, new, 1)
            print(f"+ {path.name}: 更新 imports")
        else:
            print(f"WARN: {path.name} 未找到 imports 特征")

    # 2) 插入 state hook
    if state_hook:
        old, new = state_hook
        if old in text and new not in text:
            text = text.replace(old, old + nl + new, 1)
            print(f"+ {path.name}: 插入 statsOpen state")
        else:
            print(f"WARN: {path.name} state hook 特征未找到或已存在")

    # 3) 替换 JSX 结构
    for old, new in replacements:
        if old in text:
            text = text.replace(old, new, 1)
            print(f"+ {path.name}: 替换布局区块")
        else:
            print(f"WARN: {path.name} 未找到目标 JSX，可能格式微异")

    path.write_text(text, encoding="utf-8")
    print(f"OK: {path.name} 修改完成\n")


# ==================== 1. 修复 image-info-panel.tsx ====================
p1 = root / "components/tools/image-info-panel.tsx"
t1 = p1.read_text(encoding="utf-8")

# 修复 fetchContentLength
old_fetch = """async function fetchContentLength(url: string): Promise<number | null> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = res.headers.get('content-length');
    return len ? parseInt(len, 10) : null;
  } catch {
    return null;
  }
}"""
new_fetch = """async function fetchContentLength(url: string): Promise<number | null> {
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
t1 = t1.replace(old_fetch, new_fetch)

# 修复 ResultStats 的 inputInfo 自动获取
old_input = """  const inputSize = inputInfo?.fileSize ?? file?.size ?? 0;
  const outW = result.width ?? null;
  const outH = result.height ?? null;"""
new_input = """  const [fetchedInfo, setFetchedInfo] = useState<ImageInfo | null>(null);

  useEffect(() => {
    if (!inputInfo && file) {
      readImageInfo(file).then(setFetchedInfo).catch(() => {});
    }
  }, [file, inputInfo]);

  const effectiveInfo = inputInfo || fetchedInfo;
  const inputSize = effectiveInfo?.fileSize ?? file?.size ?? 0;
  const outW = result.width ?? null;
  const outH = result.height ?? null;"""
t1 = t1.replace(old_input, new_input)

# 修复渲染尺寸
old_render_input = """<InfoRow label={t.dimensions} value={inputInfo ? `${inputInfo.width} × ${inputInfo.height}` : '—'} />"""
new_render_input = """<InfoRow label={t.dimensions} value={effectiveInfo ? `${effectiveInfo.width} × ${effectiveInfo.height}` : '—'} />"""
t1 = t1.replace(old_render_input, new_render_input)

p1.write_text(t1, encoding="utf-8")
print("OK: image-info-panel.tsx 逻辑已修复\n")


# ==================== 2. 修改 image-to-svg/page.tsx ====================
p2 = root / "app/(main)/tools/image-to-svg/page.tsx"
imports2 = (
    "import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, FileImage } from 'lucide-react';",
    "import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, FileImage, PanelRightOpen, ChevronRight } from 'lucide-react';"
)
state2 = ("  const [downloading, setDownloading] = useState(false);", "  const [statsOpen, setStatsOpen] = useState(true);")
reps2 = [
    # 外层和卡片宽度
    ('<div className="grid md:grid-cols-[1fr_300px] gap-6 items-start">\n              <div className="glass-card p-6">',
     '<div className="flex flex-col lg:flex-row gap-6 items-start">\n              <div className="flex-1 min-w-0 glass-card p-6">'),
    # 标题栏加展开按钮
    ('<button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">\n                    <RefreshCw className="w-3.5 h-3.5" /> 转换新图片\n                  </button>\n                </div>',
     '<div className="flex items-center gap-3">\n                    {!statsOpen && (\n                      <button onClick={() => setStatsOpen(true)} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">\n                        <PanelRightOpen className="w-3.5 h-3.5" /> 展开参数\n                      </button>\n                    )}\n                    <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">\n                      <RefreshCw className="w-3.5 h-3.5" /> 转换新图片\n                    </button>\n                  </div>\n                </div>'),
    # 图片并排
    ('<div className="flex flex-col gap-4">\n                  <div className="flex flex-col">\n                    <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>',
     '<div className="grid md:grid-cols-2 gap-4">\n                  <div className="flex flex-col">\n                    <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>'),
    # 包裹 ResultStats
    ('<ResultStats\n                result={result}\n                file={file}\n                engine={engine}\n                modeLabel={engine === \'supersvg\' ? SUPERSVG_MODES[svgMode].label : MODES[mode].label}\n                inputInfo={null}\n              />',
     '{statsOpen && (\n                <div className="w-full lg:w-[300px] shrink-0 relative">\n                  <button onClick={() => setStatsOpen(false)} className="absolute top-4 -left-3 z-10 w-6 h-6 bg-[#15161a] border border-white/10 rounded-full flex items-center justify-center hover:bg-white/10 text-white/60 hidden lg:flex" title="收起参数">\n                    <ChevronRight className="w-4 h-4" />\n                  </button>\n                  <ResultStats\n                    result={result}\n                    file={file}\n                    engine={engine}\n                    modeLabel={engine === \'supersvg\' ? SUPERSVG_MODES[svgMode].label : MODES[mode].label}\n                    inputInfo={null}\n                  />\n                </div>\n              )}')
]
process_file(p2, reps2, imports2, state2)


# ==================== 3. 修改 image-upscale/page.tsx ====================
p3 = root / "app/(main)/tools/image-upscale/page.tsx"
imports3 = (
    "import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle , Check } from 'lucide-react';",
    "import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle , Check, PanelRightOpen, ChevronRight } from 'lucide-react';"
)
state3 = ("  const [downloading, setDownloading] = useState(false);", "  const [statsOpen, setStatsOpen] = useState(true);")
reps3 = [
    # 外层和卡片
    ('<div className="grid md:grid-cols-[1fr_300px] gap-6 items-start">\n              <div className="glass-card p-6">',
     '<div className="flex flex-col lg:flex-row gap-6 items-start">\n              <div className="flex-1 min-w-0 glass-card p-6">'),
    # 标题栏
    ('<button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">\n                    <RefreshCw className="w-3.5 h-3.5" /> 处理新图片\n                  </button>\n                </div>',
     '<div className="flex items-center gap-3">\n                    {!statsOpen && (\n                      <button onClick={() => setStatsOpen(true)} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">\n                        <PanelRightOpen className="w-3.5 h-3.5" /> 展开参数\n                      </button>\n                    )}\n                    <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">\n                      <RefreshCw className="w-3.5 h-3.5" /> 处理新图片\n                    </button>\n                  </div>\n                </div>'),
    # 图片并排
    ('<div className="flex flex-col gap-4">\n                  <div className="flex flex-col">\n                    <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>',
     '<div className="grid md:grid-cols-2 gap-4">\n                  <div className="flex flex-col">\n                    <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>'),
    # 包裹 ResultStats
    ('<ResultStats\n                result={result}\n                variant="bitmap"\n                file={file}\n                modeLabel={MODES[mode].label}\n              />',
     '{statsOpen && (\n                <div className="w-full lg:w-[300px] shrink-0 relative">\n                  <button onClick={() => setStatsOpen(false)} className="absolute top-4 -left-3 z-10 w-6 h-6 bg-[#15161a] border border-white/10 rounded-full flex items-center justify-center hover:bg-white/10 text-white/60 hidden lg:flex" title="收起参数">\n                    <ChevronRight className="w-4 h-4" />\n                  </button>\n                  <ResultStats\n                    result={result}\n                    variant="bitmap"\n                    file={file}\n                    modeLabel={MODES[mode].label}\n                  />\n                </div>\n              )}')
]
process_file(p3, reps3, imports3, state3)


# ==================== 4. 修改 svg-to-png-panel.tsx ====================
p4 = root / "components/svg-to-png-panel.tsx"
imports4 = (
    "import {\n  Upload,\n  Download,\n  Save,\n  FileImage,\n  Loader2,\n  X,\n  ZoomIn,\n  StopCircle,\n  ArrowRight,\n  Check,\n  Sparkles,\n  Clock,\n} from 'lucide-react';",
    "import {\n  Upload,\n  Download,\n  Save,\n  FileImage,\n  Loader2,\n  X,\n  ZoomIn,\n  StopCircle,\n  ArrowRight,\n  Check,\n  Sparkles,\n  Clock,\n  PanelRightOpen,\n  ChevronRight,\n} from 'lucide-react';"
)
state4 = ("  const [loadingInitialSvg, setLoadingInitialSvg] = useState(false);", "  const [statsOpen, setStatsOpen] = useState(true);")
reps4 = [
    # 阶段 1 外层
    ('{stage === \'idle\' && (\n        <div className={source ? \'grid md:grid-cols-[1fr_300px] gap-6 items-start\' : \'\'}>\n        <div className="glass-card rounded-2xl">',
     '{stage === \'idle\' && (\n        <div className="flex flex-col lg:flex-row gap-6 items-start">\n        <div className="flex-1 min-w-0 glass-card rounded-2xl relative">\n          {source && !statsOpen && (\n            <button onClick={() => setStatsOpen(true)} className="absolute top-4 right-4 z-20 text-xs text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5 bg-white/5 px-2.5 py-1.5 rounded-lg border border-white/10">\n              <PanelRightOpen className="w-3.5 h-3.5" /> 展开参数\n            </button>\n          )}'),
    # 阶段 1 面板
    ('{source && (\n          <SvgInfoPanel\n            source={source}\n            fileSize={svgFileSize}\n            scaleLabel={`${scale}x`}\n            estimate={SCALES.find((s) => s.value === scale)?.estimate ?? \'—\'}\n          />\n        )}\n        </div>\n      )}',
     '{source && statsOpen && (\n          <div className="w-full lg:w-[300px] shrink-0 relative">\n            <button onClick={() => setStatsOpen(false)} className="absolute top-4 -left-3 z-10 w-6 h-6 bg-[#15161a] border border-white/10 rounded-full flex items-center justify-center hover:bg-white/10 text-white/60 hidden lg:flex" title="收起参数">\n              <ChevronRight className="w-4 h-4" />\n            </button>\n            <SvgInfoPanel\n              source={source}\n              fileSize={svgFileSize}\n              scaleLabel={`${scale}x`}\n              estimate={SCALES.find((s) => s.value === scale)?.estimate ?? \'—\'}\n            />\n          </div>\n        )}\n        </div>\n      )}'),
    # 阶段 3 外层
    ('{stage === \'result\' && source && pngUrl && (\n        <div className={source ? \'grid md:grid-cols-[1fr_300px] gap-6 items-start\' : \'\'}>\n        <div className="glass-card p-6">',
     '{stage === \'result\' && source && pngUrl && (\n        <div className="flex flex-col lg:flex-row gap-6 items-start">\n        <div className="flex-1 min-w-0 glass-card p-6 relative">\n          {!statsOpen && (\n            <button onClick={() => setStatsOpen(true)} className="absolute top-4 right-4 z-20 text-xs text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5 bg-white/5 px-2.5 py-1.5 rounded-lg border border-white/10">\n              <PanelRightOpen className="w-3.5 h-3.5" /> 展开参数\n            </button>\n          )}'),
    # 阶段 3 面板
    ('{source && (\n          <SvgResultStats\n            outW={outW}\n            outH={outH}\n            pngUrl={pngUrl}\n            source={source}\n            inputSize={svgFileSize}\n            scaleLabel={`${scale}x`}\n          />\n        )}\n        </div>\n      )}',
     '{source && statsOpen && (\n          <div className="w-full lg:w-[300px] shrink-0 relative">\n            <button onClick={() => setStatsOpen(false)} className="absolute top-4 -left-3 z-10 w-6 h-6 bg-[#15161a] border border-white/10 rounded-full flex items-center justify-center hover:bg-white/10 text-white/60 hidden lg:flex" title="收起参数">\n              <ChevronRight className="w-4 h-4" />\n            </button>\n            <SvgResultStats\n              outW={outW}\n              outH={outH}\n              pngUrl={pngUrl}\n              source={source}\n              inputSize={svgFileSize}\n              scaleLabel={`${scale}x`}\n            />\n          </div>\n        )}\n        </div>\n      )}')
]
process_file(p4, reps4, imports4, state4)

print("全部替换完成。请刷新浏览器查看。")