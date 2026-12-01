'use client';

import { toast } from '@/lib/toast-store';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { ImageCropperOverlay, CropperRef } from '@/components/tools/image-cropper-overlay';
import { Crop } from 'lucide-react';
import { ImageViewer } from '@/components/image-viewer';
import { ParticleProgress } from '@/components/particle-progress';
import { SaveNameDialog } from '@/components/save-name-dialog';
import { ImageInfoPanel, ResultStats } from '@/components/tools/image-info-panel';
import { commitFile, getMyFiles } from '@/lib/api/files';
import { upscaleImage } from '@/lib/api/upscale';
import { request, assetUrl, getApiBase } from '@/lib/api/client';
import { downloadFile } from '@/lib/utils';
import { useGenerationProgress } from '@/hooks/use-generation-progress';
import { UpscaleFeatures } from '@/components/tools/upscale-features';
import { useAuthStore } from '@/stores/auth-store';
import type { UpscaleResponse } from '@/types/api';
import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, PanelRightOpen, ChevronRight, ChevronLeft } from 'lucide-react';

const MODES = {
  x2: {
    label: '2倍放大',
    short: '保守放大',
    description: '只放大 2 倍，输出更自然，适合已经比较清晰的图片做轻微提升',
    suitable: '清晰的照片、插画',
    output: 'RealESRGAN_x2plus',
    estimate: '约 2-5 秒',
  },
  anime: {
    label: '动漫插画',
    short: '二次元专用',
    description: '针对动漫、插画、漫画优化，线条锐利，色块干净，保留原始风格',
    suitable: '动漫、漫画、插画',
    output: 'RealESRGAN_x4plus_anime_6B',
    estimate: '约 1-3 秒',
  },
  general: {
    label: '通用图片',
    short: '照片通用',
    description: '通用 4 倍放大，还原真实细节和纹理，适合大多数场景',
    suitable: '照片、风景、人像',
    output: 'RealESRGAN_x4plus',
    estimate: '约 3-8 秒',
  },
} as const;

type ModeKey = keyof typeof MODES;
const MODE_KEYS: ModeKey[] = ['x2', 'anime', 'general'];

function ModeSelector({ value, onChange }: { value: ModeKey; onChange: (v: ModeKey) => void }) {
  const index = MODE_KEYS.indexOf(value);
  return (
    <div className="relative grid grid-cols-3 w-full md:w-[360px] rounded-full bg-white/5 border border-white/10 p-1 select-none">
      <div className="absolute top-1 bottom-1 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/50 transition-all duration-300 ease-out pointer-events-none" style={{ left: `calc(4px + ${index} * (100% - 8px) / 3)`, width: `calc((100% - 8px) / 3)` }} />
      {MODE_KEYS.map((key) => {
        const active = key === value;
        const mode = MODES[key];
        return (
          <div key={key} className="relative group/mode">
            <button type="button" onClick={(e) => { e.stopPropagation(); onChange(key); }} className={`relative z-10 w-full px-3 py-1.5 rounded-full text-sm font-medium text-center transition-colors ${active ? 'text-[#f9cf00]' : 'text-white/70 hover:text-white'}`}>{mode.label}</button>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-72 p-4 rounded-xl bg-[#15161a] border border-white/10 shadow-2xl opacity-0 invisible group-hover/mode:opacity-100 group-hover/mode:visible transition-all duration-200 pointer-events-none z-50">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="w-9 h-9 rounded-lg bg-[#f9cf00]/15 flex items-center justify-center text-[#f9cf00] shrink-0"><Sparkles className="w-4 h-4" /></span>
                <div className="min-w-0"><h4 className="font-semibold text-sm text-white">{mode.label}</h4><p className="text-xs text-white/40">{mode.short}</p></div>
              </div>
              <p className="text-xs text-white/70 leading-relaxed mb-3">{mode.description}</p>
              <div className="flex flex-col gap-1.5 text-xs pt-3 border-t border-white/5">
                <div className="flex justify-between"><span className="text-white/40">适合</span><span className="text-white/80">{mode.suitable}</span></div>
                <div className="flex justify-between"><span className="text-white/40">模型</span><span className="text-white/60 font-mono text-[10px]">{mode.output}</span></div>
                <div className="flex justify-between items-center"><span className="text-white/40 flex items-center gap-1"><Clock className="w-3 h-3" /> 预计</span><span className="text-[#f9cf00] font-medium">{mode.estimate}</span></div>
              </div>
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px w-3 h-3 bg-[#15161a] border-r border-b border-white/10 rotate-45" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ImageUpscalePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileIdParam = searchParams.get('fileId');
  const [dialogMode, setDialogMode] = useState<'download' | 'save' | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const token = useAuthStore((s) => s.token);
  const [mode, setMode] = useState<ModeKey>('anime');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [isCropping, setIsCropping] = useState(false);
  const cropperRef = useRef<CropperRef>(null);
  const [result, setResult] = useState<UpscaleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [viewerDownload, setViewerDownload] = useState<string | undefined>();
  const [downloading, setDownloading] = useState(false);
  const [statsOpen, setStatsOpen] = useState(true);

  const genProgress = useGenerationProgress({ rampMs: 3000 });
  const [loadingInitial, setLoadingInitial] = useState(false);

  // 需求 8：从 URL 的 fileId 加载文件
  useEffect(() => {
    if (!fileIdParam || !token) return;
    const id = Number(fileIdParam);
    if (isNaN(id)) return;

    (async () => {
      setLoadingInitial(true);
      try {
        const allFiles = await getMyFiles();
        const found = allFiles.find((x) => x.id === id);
        if (!found) {
          setError('文件不存在');
          return;
        }
        const res = await fetch(assetUrl(found.originalUrl));
        const blob = await res.blob();
        const fileObj = new File([blob], found.name, { type: blob.type });
        setFile(fileObj);
        setPreview(URL.createObjectURL(blob));
      } catch (err) {
        setError('加载文件失败');
      } finally {
        setLoadingInitial(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileIdParam, token]);
  const abortRef = useRef<AbortController | null>(null);
  const pendingResultRef = useRef<UpscaleResponse | null>(null);

  const onDrop = useCallback((accepted: File[]) => {
    const f = accepted[0];
    if (!f) return;
    setFile(f);
    setResult(null);
    setError('');
    setPreview('');
    setTimeout(() => {
      setPreview(URL.createObjectURL(f));
    }, 0);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
    disabled: isCropping,
  });

  
  const handleUpscale = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) { router.push('/login'); return; }
    if (!file) { setError('请先选择图片'); return; }

    pendingResultRef.current = null;
    setError('');
    await genProgress.start();

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const taskId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString() + Math.random().toString(36).substring(2);

      let sse: EventSource | null = null;
      let currentConvId: number | null = null; // 局部变量，避免 window 污染

      // 定义一个带重试的拉取函数
      const fetchFinalResult = async (convId: number, retries = 10) => {
        for (let i = 0; i < retries; i++) {
          try {
            const pollRes = await request<any>(`/api/conversions/${convId}`);
            if (pollRes.status === 'success' && pollRes.resultUrl) {
              const finalRes: UpscaleResponse = {
                ...res,
                status: 'success',
                resultUrl: pollRes.resultUrl,
                width: pollRes.width,
                height: pollRes.height,
                processTimeMs: pollRes.processTimeMs,
                fileSize: pollRes.fileSize,
              } as any;
              await genProgress.complete();
              setResult(finalRes);
              setLoading(false);
              return;
            } else if (pollRes.status === 'failed') {
              setError(pollRes.errorMessage || '超分失败');
              genProgress.close();
              setLoading(false);
              return;
            }
          } catch (err) {
            console.error('拉取状态失败，准备重试:', err);
          }
          // 没成功就等 500ms 再试
          await new Promise(r => setTimeout(r, 500));
        }
        setError('拉取结果超时，请稍后在“我的文件”查看');
        genProgress.close();
        setLoading(false);
      };

      // 先建立 SSE
      const sseUrl = `${getApiBase()}/api/sse/progress/${taskId}`;
      sse = new EventSource(sseUrl);

      sse.addEventListener('progress', async (e) => {
        const data = JSON.parse(e.data);
        if (data.percent) {
          genProgress.setExternalProgress(data.percent);
        }

        if (data.percent === 100 || data.stage === 'done') {
          if (sse) sse.close();
          // 如果此时还没拿到 currentConvId，轮询等待一下
          let waitCount = 0;
          while (!currentConvId && waitCount < 20) {
            await new Promise(r => setTimeout(r, 100));
            waitCount++;
          }
          if (currentConvId) {
            await fetchFinalResult(currentConvId);
          }
        }
      });

      sse.addEventListener('error', (e: any) => {
        console.error('SSE Error:', e);
        if (sse) sse.close();
        if (currentConvId) {
          fetchFinalResult(currentConvId, 60); // SSE 中断时持续轮询任务结果
        } else {
          // SSE 可能先于提交响应断开；等 conversionId 到达后由后续路径兜底。
          console.warn('SSE disconnected before conversion id was returned');
        }
      });

      // 发起超分请求（这里也是异步的，所以不一定什么时候返回）
      const res = await upscaleImage(file, mode, taskId, controller.signal);

      if (res.status === 'processing' && res.conversionId) {
        currentConvId = res.conversionId;
        // 如果此时 SSE 已经收到了 100%（比如后端瞬间跑完了），马上拉取结果
        // 由于上方的循环正在等待，这里赋了值它就能退出等待并去拉取
      } else if (res.status === 'success' && res.resultUrl) {
        if (sse) sse.close();
        await genProgress.complete();
        setResult(res);
        setLoading(false);
      } else {
        if (sse) sse.close();
        setError(res.message || '超分失败');
        genProgress.close();
        setLoading(false);
      }
    } catch (err) {
      genProgress.close();
      setLoading(false);
      if (err instanceof Error && err.name === 'AbortError') {
        // 用户主动取消
      } else {
        setError(err instanceof Error ? err.message : '超分失败');
      }
    }
  };

  const handleRegatherComplete = () => {
    const res = pendingResultRef.current;
    if (res) {
      setResult(res);
      pendingResultRef.current = null;
    }
    setLoading(false);
    genProgress.close();
  };

  const handleCancel = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    pendingResultRef.current = null;
    genProgress.close();
    setLoading(false);
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!result?.resultUrl) return;
    setDialogMode('download');
  };

  const handleSaveClick = () => {
    if (!result?.fileId) return;
    setDialogMode('save');
  };

  const handleDialogConfirm = async (finalName: string) => {
    if (!result) return;
    const mode = dialogMode;
    setDialogMode(null);

    if (mode === 'download') {
      setDownloading(true);
      try {
        const name = finalName.endsWith('.png') ? finalName : `${finalName}.png`;
        await downloadFile(assetUrl(result.resultUrl!), name);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '下载失败');
      } finally {
        setDownloading(false);
      }
      return;
    }

    if (mode === 'save') {
      setSaving(true);
      try {
        const name = finalName.endsWith('.png') ? finalName : `${finalName}.png`;
        await commitFile(result.fileId, name);
        setSavedMsg('已保存到我的文件');
        setSaved(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '保存失败');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleDialogCancel = () => setDialogMode(null);

  const clearAll = () => { setFile(null); setPreview(''); setResult(null); setError(''); setSaved(false); setSavedMsg(''); };
  const openViewer = (src: string, download?: string) => { setViewerSrc(src); setViewerDownload(download); };

  return (
    <>
      <Header />
      <main className="min-h-[calc(100vh-64px)] py-6 px-4 md:py-12 md:px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-6xl mx-auto">
          <div className="text-center mb-6 md:mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-4">
              <Sparkles className="w-4 h-4 text-[#f9cf00]" /> Real-ESRGAN 超分
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">AI 放大</h1>
            <p className="text-[#f2f2f2]/50">AI 放大图片，保留细节，提升清晰度</p>
          </div>

          {!result ? (
            <div className={file ? 'grid md:grid-cols-[1fr_300px] gap-6 items-start' : ''}>
              <div className="glass-card rounded-2xl relative">
                {preview && !isCropping && (
                    <div className="absolute top-4 right-4 flex items-center gap-2 z-30">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setIsCropping(true); }} 
                        className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur border border-white/10 text-[#f9cf00] text-xs font-medium hover:bg-black/80 transition-colors flex items-center gap-1.5 shadow-sm"
                      >
                        <Crop className="w-3.5 h-3.5" /> 裁剪
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); clearAll(); }} 
                        className="w-8 h-8 rounded-full bg-black/60 backdrop-blur flex items-center justify-center hover:bg-black/80 transition-colors border border-white/10 shadow-sm"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div {...getRootProps()} className={`group/upload cursor-pointer transition-all rounded-t-2xl ${isDragActive ? 'bg-[#f9cf00]/5' : 'hover:bg-white/[0.02]'}`}>
                  <input {...getInputProps()} />
                  <div className="py-10 px-4 md:py-16 md:px-6">
                    {loadingInitial ? (
                      <div className="flex flex-col items-center justify-center gap-3 py-16 text-white/60">
                        <div className="w-8 h-8 border-2 border-white/20 border-t-[#f9cf00] rounded-full animate-spin" />
                        <p className="text-sm">正在加载图片…</p>
                      </div>
                    ) : preview ? (
                      <div className="relative">
                        <img
                          src={preview}
                          alt="预览"
                          className={`max-h-96 mx-auto rounded-xl transition-all ${error ? 'opacity-40' : ''}`}
                        />
                        
                        {error && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleUpscale(e); }}
                            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 rounded-xl group/retry z-[5]"
                          >
                            <div className="w-16 h-16 rounded-full bg-[#f9cf00]/20 border-2 border-[#f9cf00] flex items-center justify-center group-hover/retry:bg-[#f9cf00]/30 transition-colors">
                              <RefreshCw className="w-7 h-7 text-[#f9cf00]" />
                            </div>
                            <span className="text-white font-medium">点击重试</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="relative w-20 h-20 mx-auto mb-6 rounded-2xl bg-white/5 flex items-center justify-center">
                          <ImagePlus className={`absolute w-10 h-10 text-[#f2f2f2]/40 transition-opacity duration-500 ${isDragActive ? 'opacity-0' : 'opacity-100 group-hover/upload:opacity-0'}`} />
                          <FolderUp className={`absolute w-10 h-10 text-[#f9cf00] transition-opacity duration-500 ${isDragActive ? 'opacity-100' : 'opacity-0 group-hover/upload:opacity-100'}`} />
                        </div>
                        <div className="relative h-7 mb-2">
                          <span className={`absolute inset-0 flex items-center justify-center text-lg font-medium transition-opacity duration-500 ${isDragActive ? 'opacity-0' : 'opacity-100 group-hover/upload:opacity-0'}`}>快速生成图片</span>
                          <span className={`absolute inset-0 flex items-center justify-center text-lg font-medium transition-opacity duration-500 ${isDragActive ? 'opacity-100' : 'opacity-0 group-hover/upload:opacity-100'}`}>{isDragActive ? '松开以上传' : '点击、拖拽或粘贴图片至此'}</span>
                        </div>
                        <p className="text-sm text-[#f2f2f2]/40">支持 PNG / JPG / WebP · 最大 50MB</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="border-t border-dashed border-white/15" />
                <div className="p-4 rounded-b-2xl">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <ModeSelector value={mode} onChange={setMode} />
                    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 md:ml-auto w-full md:w-auto">
                      {file && <span className="text-xs text-[#f2f2f2]/50 truncate max-w-full md:max-w-[240px]">{file.name} · {(file.size / 1024).toFixed(1)} KB</span>}
                      <button onClick={handleUpscale} disabled={loading || !file || !!error} className="btn-primary w-full md:w-auto justify-center">
                        {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> 超分中</> : <>开始超分 <ArrowRight className="w-4 h-4" /></>}
                      </button>
                    </div>
                  </div>
                  {error && <div className="mt-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">{error}</div>}
                </div>
              </div>
              <ImageInfoPanel
                file={file}
                variant="upscale"
                modeLabel={MODES[mode].label}
                estimate={MODES[mode].estimate}
                params={{ model: MODES[mode].output, scale: mode === 'x2' ? '2' : '4' }}
              />
            </div>
          ) : (
            <div className="flex flex-col lg:flex-row gap-6 items-start relative">
              <div className="flex-1 min-w-0 glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-semibold">超分结果</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/40 text-[#f9cf00] text-xs font-medium">{MODES[mode].label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    
                    <button 
  onClick={(e) => { e.stopPropagation(); setResult(null); if (!statsOpen) setStatsOpen(true); }} 
  disabled={loading} 
  className="text-sm text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors flex items-center gap-1.5 font-medium mr-2"
>
  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} 重新超分
</button>
<button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5" /> 处理新图片
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-6">
                  <div className="flex flex-col">
                    <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>
                    <div className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group"
                        style={{ aspectRatio: '16 / 9', contain: 'layout paint style' }} onClick={() => openViewer(assetUrl(result.originalUrl)!)}>
                      <img src={assetUrl(result.originalUrl)} alt="原图" decoding="async" className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>
                    </div>
                  </div>
                  <div className="flex flex-col">
                    <p className="text-sm text-[#f2f2f2]/50 mb-3">超分后</p>
                    <div className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group" style={{ aspectRatio: '16 / 9' }} onClick={() => openViewer(assetUrl(result.resultUrl)!, assetUrl(result.resultUrl)!)}>
                      <img src={assetUrl(result.resultUrl)}  alt="超分后" decoding="async" className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none"  onLoad={() => genProgress.close()} />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button onClick={handleDownload} disabled={downloading} className="btn-primary">
                    {downloading ? <><Loader2 className="w-4 h-4 animate-spin" /> 下载中</> : <><Download className="w-4 h-4" /> 下载图片</>}
                  </button>
                  <button
                    onClick={handleSaveClick}
                    disabled={saving || saved}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> 保存中</>
                    ) : saved ? (
                      <><Check className="w-4 h-4" /> 已保存</>
                    ) : (
                      <><Sparkles className="w-4 h-4" /> 保存到我的文件</>
                    )}
                  </button>
                </div>

                {savedMsg && (
                  <div className="mt-3 px-4 py-2 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-sm text-center">
                    {savedMsg}
                  </div>
                )}
              </div>
              <div className={`hidden lg:flex absolute top-1/2 -translate-y-1/2 z-20 transition-all duration-300 ${statsOpen ? 'right-[300px] -mr-3' : 'right-0 -mr-3'}`}>
                  <button
                    onClick={() => setStatsOpen(!statsOpen)}
                    className="w-6 h-12 bg-[#15161a] border border-white/10 rounded-md flex items-center justify-center hover:bg-white/10 text-white/60 shadow-lg"
                    title={statsOpen ? "收起参数" : "展开参数"}
                  >
                    {statsOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>
                </div>

                {statsOpen && (
                  <div className="w-full lg:w-[300px] shrink-0 lg:sticky lg:top-24">
                    <ResultStats
                    result={result}
                    variant="bitmap"
                    file={file}
                    modeLabel={MODES[mode].label}
                  />
                </div>
              )}
            </div>
          )}
        </div>
        <UpscaleFeatures />
      </main>

      {genProgress.visible && preview && (
        <div className="fixed inset-0 z-[200] bg-black/88 backdrop-blur-md flex flex-col items-center justify-center px-4">
          <div className="w-full max-w-[900px]" style={{ height: 'min(65vh, 600px)' }}>
            <ParticleProgress imageUrl={preview} progress={genProgress.progress} onRegatherComplete={handleRegatherComplete} />
          </div>
          <div className="mt-6 text-center">
            <p className="text-lg font-medium text-white mb-2">生成中... {Math.floor(genProgress.progress)}%</p>
            <p className="text-sm text-white/40 mb-4">{MODES[mode].label}模式 · 预计 {MODES[mode].estimate.replace('约 ', '')}</p>
            <button onClick={handleCancel} className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/10 border border-white/15 text-white/80 hover:bg-white/15 transition-colors text-sm">
              <StopCircle className="w-4 h-4" /> 终止转换
            </button>
          </div>
        </div>
      )}

      {viewerSrc && <ImageViewer src={viewerSrc} alt="预览" downloadUrl={viewerDownload} onClose={() => setViewerSrc(null)} />}

      
<SaveNameDialog
      
  open={dialogMode !== null}
      
  defaultName={
      
    result
      
      ? (result.originalUrl?.split('/').pop()?.replace(/\.[^.]+$/, '') || 'upscaled') + '.png'
      
      : 'upscaled.png'
      
  }
      
  title={dialogMode === 'save' ? '保存到我的文件' : '下载图片'}
      
  confirmText={dialogMode === 'save' ? '保存' : '下载'}
      
  onConfirm={handleDialogConfirm}
      
  onCancel={handleDialogCancel}
      
/>
    </>
  );
}
