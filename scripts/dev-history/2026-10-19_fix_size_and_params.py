import sys
import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修复 image-info-panel.tsx ====================
p1 = base / "components" / "tools" / "image-info-panel.tsx"
if p1.exists():
    t1 = p1.read_text(encoding="utf-8")

    # 1.1 替换 getFileSize，加超时避免卡死
    pattern = r"async function getFileSize\(url: string\): Promise<number \| null> \{.*?\n\}"
    new_fetch = """async function getFileSize(url: string): Promise<number | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, { method: 'HEAD', signal: controller.signal });
    const len = res.headers.get('content-length');
    if (len) return parseInt(len, 10);
  } catch {}
  finally {
    clearTimeout(timeoutId);
  }

  // Fallback: GET 请求读 blob 大小（加超时防止大图卡死）
  const controller2 = new AbortController();
  const timeoutId2 = setTimeout(() => controller2.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller2.signal });
    const blob = await res.blob();
    return blob.size;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId2);
  }
}"""
    t1 = re.sub(pattern, new_fetch, t1, flags=re.DOTALL)
    if "getFileSize" not in t1:
        # 如果连 getFileSize 都没有，那就说明之前没替换成功，得从 fetchContentLength 找
        pattern2 = r"async function fetchContentLength\(url: string\): Promise<number \| null> \{.*?\n\}"
        t1 = re.sub(pattern2, new_fetch.replace("getFileSize", "fetchContentLength"), t1, flags=re.DOTALL)

    # 确保调用处名字统一
    t1 = t1.replace("fetchContentLength(url)", "getFileSize(url)")

    # 1.2 修复 ImageInfoPanel 里的 upscale 参数显示
    old_upscale = """      <SectionTitle>{variant === 'upscale' ? t.currentModel : t.currentMode}</SectionTitle>
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}
      <InfoRow label={variant === 'upscale' ? t.currentModel : t.mode} value={modeLabel} />
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />"""
    
    new_upscale = """      <SectionTitle>{variant === 'upscale' ? '处理设置' : t.currentMode}</SectionTitle>
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}
      {variant === 'upscale' ? (
        <>
          <InfoRow label="模型" value={modeLabel} />
          {info && params?.model && <InfoRow label="架构" value={String(params.model).replace('RealESRGAN_', '')} />}
          {info && params?.scale && (
             <InfoRow label="预计输出" value={`${Math.round(info.width * parseInt(String(params.scale)))} × ${Math.round(info.height * parseInt(String(params.scale)))}`} />
          )}
          {params?.scale && <InfoRow label="倍率" value={String(params.scale)} />}
        </>
      ) : (
        <InfoRow label={t.mode} value={modeLabel} />
      )}
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />"""
    
    t1 = re.sub(r"<SectionTitle>\{variant === 'upscale'.*?<InfoRow label=\{t.estimate\}.*?\/>", new_upscale, t1, flags=re.DOTALL)

    # 1.3 修复 ResultStats 里的“放大倍率”显示
    old_process = """      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />"""
    new_process = """      <SectionTitle>{t.process}</SectionTitle>
      {variant === 'svg' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} />
      )}
      <InfoRow label={t.mode} value={modeLabel} />
      {variant === 'bitmap' && effectiveInfo && outW && outH && (
        <InfoRow label="放大倍率" value={`${(outW / effectiveInfo.width).toFixed(1)}x`} />
      )}"""
    t1 = t1.replace(old_process, new_process)

    # 确保 ResultStats 里的 effectiveInfo 存在
    if "const effectiveInfo = inputInfo || fetchedInfo;" not in t1:
        t1 = t1.replace("const inputSize = inputInfo?.fileSize ?? file?.size ?? 0;", 
                        "const effectiveInfo = inputInfo || fetchedInfo;\n  const inputSize = effectiveInfo?.fileSize ?? file?.size ?? 0;")

    p1.write_text(t1, encoding="utf-8")
    print("OK: image-info-panel.tsx 逻辑已重构")


# ==================== 2. 修复 image-upscale/page.tsx 传参 ====================
p3 = base / "app" / "(main)" / "tools" / "image-upscale" / "page.tsx"
if p3.exists():
    t3 = p3.read_text(encoding="utf-8")
    
    # 确保 ImageInfoPanel 传了 scale
    if 'params={{ model: MODES[mode].output, scale: mode === \'x2\' ? \'2\' : \'4\' }}' not in t3:
        t3 = re.sub(
            r"params=\{\{ model: MODES\[mode\]\.output(.*?)\}\}",
            "params={{ model: MODES[mode].output, scale: mode === 'x2' ? '2' : '4' }}",
            t3
        )
    
    # 确保 ResultStats 传了 inputInfo（如果没传）
    # 原来传的是 <ResultStats result={result} variant="bitmap" file={file} modeLabel={MODES[mode].label} />
    # 我们不需要改传入，因为 ResultStats 内部会自己通过 file 获取 fetchedInfo。
    p3.write_text(t3, encoding="utf-8")
    print("OK: image-upscale/page.tsx 参数已更新")
