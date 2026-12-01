'use client';

import { toast } from '@/lib/toast-store';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { ImageCropperOverlay, CropperRef } from '@/components/tools/image-cropper-overlay';
import { Crop } from 'lucide-react';
import { ImageViewer } from '@/components/image-viewer';
import { SaveNameDialog } from '@/components/save-name-dialog';
import { ParticleProgress } from '@/components/particle-progress';
import { ImageInfoPanel, ResultStats } from '@/components/tools/image-info-panel';
import { SvgToPngPanel } from '@/components/svg-to-png-panel';
import { PngFeatures } from '@/components/tools/png-features';
import { getMyFiles, commitFile } from '@/lib/api/files';
import { assetUrl, getApiBase } from '@/lib/api/client';
import { downloadFile } from '@/lib/utils';
import { preloadImage } from '@/lib/utils/preload';
import { useGenerationProgress } from '@/hooks/use-generation-progress';
import { useAuthStore } from '@/stores/auth-store';
import { convertImage, convertImageSuperSvg, checkSupersvgHealth, getConversionById, type ConvertEngine } from '@/lib/api/conversion';
import type { ConvertResponse } from '@/types/api';
import { ImagePlus, FolderUp, Download, X, ArrowRight, Loader2, ZoomIn, RefreshCw, Sparkles, Clock, StopCircle, Check, FileImage } from 'lucide-react';

const MODES = {
  standard: { label: '标准', short: '快速转换', description: '快速矢量化，文件小，适合图标、Logo 等简单图形', suitable: '图标、Logo、简单插画', output: '文件最小，速度最快', estimate: '约 1-5 秒', params: { color_precision: 6, layer_difference: 16, length_threshold: 4.0, filter_speckle: 4, max_iterations: 10, splice_threshold: 45 } },
  high: { label: '高精度', short: '细节优先', description: '保留更多颜色和细节，适合有渐变的插画', suitable: '插画、有渐变的图片', output: '文件中等，细节丰富', estimate: '约 5-30 秒', params: { color_precision: 8, layer_difference: 6, length_threshold: 2.0, filter_speckle: 4, max_iterations: 20, splice_threshold: 30 } },
  ultra: { label: '超高清', short: '极致细节', description: '最大程度还原细节，渐变过渡更平滑，文件最大，适合专业场景', suitable: '需要印刷、专业设计', output: '文件最大，渐变最平滑', estimate: '约 1-3 分钟', params: { color_precision: 8, layer_difference: 4, length_threshold: 1.5, filter_speckle: 2, max_iterations: 30, splice_threshold: 20 } },
} as const;
type ModeKey = keyof typeof MODES;
const MODE_KEYS: ModeKey[] = ['standard', 'high', 'ultra'];

const SUPERSVG_MODES = {
  fast: { label: '精简', path_num: 500, estimate: '约 1-2 分钟', description: '路径数少，文件小，转换最快' },
  normal: { label: '标准', path_num: 1000, estimate: '约 2-4 分钟', description: '论文默认配置，细节与体积均衡' },
  fine: { label: '精细', path_num: 2000, estimate: '约 4-8 分钟', description: '路径数更多，细节最丰富，耗时最长' },
} as const;
type SupersvgModeKey = keyof typeof SUPERSVG_MODES;
const SUPERSVG_MODE_KEYS: SupersvgModeKey[] = ['fast', 'normal', 'fine'];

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
                <div className="flex justify-between"><span className="text-white/40">输出</span><span className="text-white/60 text-[10px]">{mode.output}</span></div>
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

function EngineSelector({ value, onChange }: { value: ConvertEngine; onChange: (v: ConvertEngine) => void }) {
  const items: { key: ConvertEngine; label: string; hint: string }[] = [
    { key: 'vtracer', label: 'VTracer', hint: '本机 CPU · 秒级' },
    { key: 'supersvg', label: 'SuperSVG', hint: '云 GPU · 分钟级' },
  ];
  return (
    <div className="flex w-full md:inline-flex md:w-auto rounded-full bg-white/5 border border-white/10 p-1 select-none">
      {items.map((it) => {
        const active = it.key === value;
        return (
          <button key={it.key} type="button" onClick={(e) => { e.stopPropagation(); onChange(it.key); }} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${active ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]' : 'text-white/70 hover:text-white'}`}>
            {it.label} <span className="text-[10px] opacity-60">{it.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

function SupersvgModeSelector({ value, onChange }: { value: SupersvgModeKey; onChange: (v: SupersvgModeKey) => void }) {
  return (
    <div className="inline-flex rounded-full bg-white/5 border border-white/10 p-1 select-none">
      {SUPERSVG_MODE_KEYS.map((key) => {
        const active = key === value;
        const m = SUPERSVG_MODES[key];
        return (
          <button key={key} type="button" title={`${m.description} · ${m.estimate}`} onClick={(e) => { e.stopPropagation(); onChange(key); }} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${active ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]' : 'text-white/70 hover:text-white'}`}>
            {m.label}
          </button>
        );
      })}
    </div>
  );
}

function SupersvgTileSelector({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const items = [
    { value: 1, label: '不分块' },
    { value: 2, label: '2×2 分块' },
    { value: 3, label: '3×3 分块' },
  ];
  return (
    <div className="inline-flex rounded-full bg-white/5 border border-white/10 p-1 select-none">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button key={it.value} type="button" title={it.value === 1 ? '整图推理，等效 512 分辨率' : `切成 ${it.value * it.value} 块，每块用满 512 预算，等效分辨率约 ${it.value} 倍`} onClick={(e) => { e.stopPropagation(); onChange(it.value); }} className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${active ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/50 text-[#f9cf00]' : 'text-white/70 hover:text-white'}`}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

export default function ImageToSvgPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const fileIdParam = searchParams.get('fileId');
  const initialTab: 'img2svg' | 'svg2png' = tabParam === 'svg2png' ? 'svg2png' : 'img2svg';
  const [tab, setTab] = useState<'img2svg' | 'svg2png'>(initialTab);
  
  const [dialogMode, setDialogMode] = useState<'download' | 'save' | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const token = useAuthStore((s) => s.token);

  const [mode, setMode] = useState<ModeKey>('standard');
  const [engine, setEngine] = useState<ConvertEngine>('vtracer');
  const [svgMode, setSvgMode] = useState<SupersvgModeKey>('normal');
  const [tile, setTile] = useState<number>(1);
  const [gpuStatus, setGpuStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>('');
  const [isCropping, setIsCropping] = useState(false);
  const cropperRef = useRef<CropperRef>(null);
  const [result, setResult] = useState<ConvertResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [viewerDownload, setViewerDownload] = useState<string | undefined>();
  const [downloading, setDownloading] = useState(false);

  const [initialSvgContent, setInitialSvgContent] = useState('');
  const [initialPreviewUrl, setInitialPreviewUrl] = useState('');
  const [loadingInitialSvg, setLoadingInitialSvg] = useState(false);
  const [loadingInitialImg, setLoadingInitialImg] = useState(false);
  const [initialSvgName, setInitialSvgName] = useState('');

  const [customParams, setCustomParams] = useState<Record<string, number>>({ ...MODES['standard'].params });
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [usePreprocess, setUsePreprocess] = useState(false);

  const genProgress = useGenerationProgress();
  const abortRef = useRef<AbortController | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const pendingResultRef = useRef<ConvertResponse | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const currentTaskIdRef = useRef<string | null>(null);

  // 彻底中断并清理旧任务
  const cleanupOngoingTask = useCallback(() => {
    if (abortRef.current) { abortRef.current.abort(); abortRef.current = null; }
    if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
    if (pollTimerRef.current) { clearInterval(pollTimerRef.current); pollTimerRef.current = null; }
    currentTaskIdRef.current = null;
  }, []);

  useEffect(() => {
    if (engine !== 'supersvg') return;
    let cancelled = false;
    setGpuStatus('checking');
    checkSupersvgHealth().then((r) => { if (!cancelled) setGpuStatus(r.available ? 'online' : 'offline'); }).catch(() => { if (!cancelled) setGpuStatus('offline'); });
    return () => { cancelled = true; };
  }, [engine]);

  useEffect(() => { setTab(tabParam === 'svg2png' ? 'svg2png' : 'img2svg'); }, [tabParam]);

  useEffect(() => {
    if (!fileIdParam || !token) return;
    const id = Number(fileIdParam);
    if (isNaN(id)) return;
    (async () => {
      try {
        const allFiles = await getMyFiles();
        const found = allFiles.find((x) => x.id === id);
        if (!found) { setError('文件不存在'); return; }
        if (tab === 'img2svg') {
          const isUpscaled = found.source === 'upscale' && !!found.svgUrl;
          const targetUrl = isUpscaled ? found.svgUrl : found.originalUrl;
          if (targetUrl) {
            setLoadingInitialImg(true);
            try {
              const res = await fetch(assetUrl(targetUrl));
              const blob = await res.blob();
              setFile(new File([blob], found.name, { type: blob.type }));
              setPreview(URL.createObjectURL(blob));
            } catch { setError('加载图片失败'); } finally { setLoadingInitialImg(false); }
          }
        } else {
          setInitialPreviewUrl(found.thumbnailUrl ? assetUrl(found.thumbnailUrl) : '');
          setInitialSvgName(found.name.replace(/\.svg$/i, ''));
          setLoadingInitialSvg(true);
          try {
            const res = await fetch(assetUrl(found.svgUrl));
            setInitialSvgContent(await res.text());
          } catch { setError('加载 SVG 失败'); } finally { setLoadingInitialSvg(false); }
        }
      } catch { setError('加载文件失败'); }
    })();
  }, [fileIdParam, token, tab]);

  const onDrop = useCallback((accepted: File[]) => {
    const f = accepted[0];
    if (!f) return;
    cleanupOngoingTask();
    genProgress.close();
    setLoading(false);
    setFile(f); setResult(null); setError(''); setPreview('');
    setTimeout(() => setPreview(URL.createObjectURL(f)), 0);
  }, [cleanupOngoingTask, genProgress]); 

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, 
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'] }, 
    maxFiles: 1, 
    maxSize: 50 * 1024 * 1024,
    disabled: isCropping, // 裁剪模式下禁用整个拖拽/点击上传
  });

  const clearAll = () => {
    cleanupOngoingTask();
    genProgress.close();
    setLoading(false);
    setFile(null); setPreview(''); setResult(null); setError(''); setSaved(false); setSavedMsg('');
    router.replace(tab === 'img2svg' ? '/tools/image-to-svg' : '/tools/image-to-svg?tab=svg2png');
  };

  const handleRegatherComplete = () => {
    if (pendingResultRef.current) {
      setResult(pendingResultRef.current);
      pendingResultRef.current = null;
      genProgress.close();
    }
  };

  const handleCancel = () => {
    cleanupOngoingTask();
    genProgress.close();
    setLoading(false);
  };

  const handleConvert = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) { router.push('/login'); return; }
    if (!file) { setError('请先选择图片'); return; }

    // 1. 彻底中断并清理之前的旧任务（防止旧图诈尸）
    cleanupOngoingTask();

    pendingResultRef.current = null;
    setError('');
    await genProgress.start();

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      // 2. 生成新的 taskId 并记录，标识当前唯一任务
      const taskId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString() + Math.random().toString(36).substring(2);
      
      currentTaskIdRef.current = taskId;

      // 3. 发起请求
      const res = engine === 'supersvg'
        ? await convertImageSuperSvg(file, { path_num: SUPERSVG_MODES[svgMode].path_num, tile }, taskId, controller.signal)
        : await convertImage(file, { ...(isCustomMode ? customParams : MODES[mode].params), use_preprocess: usePreprocess }, taskId, controller.signal);

      // 如果请求返回时，发现当前 taskId 变了（用户取消了或者换了图），直接中断
      if (currentTaskIdRef.current !== taskId) return;

      if (res.status === 'success' && res.originalUrl && res.svgUrl) {
        // 同步模式（比如 SuperSVG）
        await Promise.all([preloadImage(assetUrl(res.originalUrl)), preloadImage(assetUrl(res.svgUrl))]);
        setResult(res);
        setLoading(false);
      } else if (res.status === 'processing' && res.conversionId) {
        // 异步模式（RabbitMQ）：启动 SSE 接收进度
        const sseUrl = `${getApiBase()}/api/sse/progress/${taskId}`;
        
        // 4. 将 EventSource 挂载到 Ref 上，方便随时强制关闭
        sseRef.current = new EventSource(sseUrl);
        const sse = sseRef.current;

        sse.addEventListener('progress', async (e) => {
          // 竞态拦截：如果不是当前任务，直接丢弃回调
          if (currentTaskIdRef.current !== taskId) return;

          const data = JSON.parse(e.data);
          if (data.percent) {
            genProgress.setExternalProgress(data.percent); // 注入真实进度
          }

          if (data.percent === 100 || data.stage === 'done') {
            if (sse) sse.close();
            try {
              const pollRes = await getConversionById(res.conversionId!);
              
              // 拉取结果时再次拦截竞态
              if (currentTaskIdRef.current !== taskId) return;

              if (pollRes.status === 'success' && pollRes.resultUrl) {
                const finalRes: ConvertResponse = {
                  ...res,
                  ...pollRes,
                  status: 'success',
                  svgUrl: pollRes.resultUrl,
                };
                if (finalRes.originalUrl && finalRes.svgUrl) {
                  await Promise.all([preloadImage(assetUrl(res.originalUrl)), preloadImage(assetUrl(res.svgUrl))]);
                }
                setResult(finalRes);
                setLoading(false);
              } else if (pollRes.status === 'failed') {
                setError(pollRes.errorMessage || '转换失败');
                genProgress.close();
                setLoading(false);
              }
            } catch (err) {
              setError('拉取结果失败');
              genProgress.close();
              setLoading(false);
            }
          }
        });

        sse.addEventListener('error', (e: any) => {
          // 竞态拦截
          if (currentTaskIdRef.current !== taskId) return;

          console.error('SSE Error:', e);
          if (e.data) {
            try {
              const errData = JSON.parse(e.data);
              setError(errData.message || '转换失败');
            } catch {
              setError('转换失败');
            }
            if (sse) sse.close();
            genProgress.close();
            setLoading(false);
          } else {
            // SSE 网络中断不代表转换失败；继续查询持久化任务状态。
            if (sse) sse.close();
            void (async () => {
              for (let i = 0; i < 60; i++) {
                if (currentTaskIdRef.current !== taskId) return;
                try {
                  const pollRes = await getConversionById(res.conversionId!);
                  if (pollRes.status === 'success' && pollRes.resultUrl) {
                    const finalRes: ConvertResponse = { ...res, ...pollRes, status: 'success', svgUrl: pollRes.resultUrl };
                    setResult(finalRes);
                    setLoading(false);
                    return;
                  }
                  if (pollRes.status === 'failed') {
                    setError(pollRes.errorMessage || '转换失败');
                    genProgress.close();
                    setLoading(false);
                    return;
                  }
                } catch { /* transient network error: retry */ }
                await new Promise(resolve => setTimeout(resolve, 1000));
              }
              setError('进度连接中断，任务仍可能在后台运行；请到“我的文件”查看结果');
              genProgress.close();
              setLoading(false);
            })();
          }
        });

      } else {
        // 其他异常
        setError(res.message || '转换失败');
        genProgress.close();
        setLoading(false);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : '转换失败');
      genProgress.close();
      setLoading(false);
    }
  };

    const handleDownloadSvg = async () => {
    if (!result?.svgUrl) return;
    setDownloading(true);
    try {
      const name = (result.originalUrl?.split('/').pop()?.replace(/\.[^.]+$/, '') || 'result') + '.svg';
      await downloadFile(assetUrl(result.svgUrl), name);
    } catch (err) {
      setError(err instanceof Error ? err.message : '下载失败');
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveClick = () => {
    if (!result?.fileId) return;
    setDialogMode('save');
  };

  const handleDialogConfirm = async (finalName: string) => {
    if (!result?.fileId) return;
    setDialogMode(null);
    if (dialogMode === 'download') {
      handleDownloadSvg();
      return;
    }
    setSaving(true);
    try {
      const name = finalName.endsWith('.svg') ? finalName : `${finalName}.svg`;
      await commitFile(result.fileId, name);
      setSaved(true);
      setSavedMsg('已保存到我的文件');
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally { setSaving(false); }
  };

  const openViewer = (src: string, dl?: string) => { setViewerSrc(src); setViewerDownload(dl); };

  return (
    <>
      <Header />
      
      {tab === 'img2svg' && (
        <main className="min-h-[calc(100vh-64px)] py-6 px-4 md:py-12 md:px-6 relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />
          <div className="relative max-w-6xl mx-auto">
            <div className="text-center mb-6 md:mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-4">
                <Sparkles className="w-4 h-4 text-[#f9cf00]" /> {engine === 'supersvg' ? 'SuperSVG 矢量化（云 GPU）' : 'VTracer 矢量化'}
              </div>
              <h1 className="text-3xl md:text-4xl font-bold mb-3">图片转 SVG</h1>
              <p className="text-[#f2f2f2]/50">上传图片，一键生成矢量图形</p>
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
                      {loadingInitialImg ? (
                        <div className="flex flex-col items-center justify-center gap-3 py-16 text-white/60"><Loader2 className="w-8 h-8 animate-spin text-[#f9cf00]" /><p className="text-sm">正在加载图片…</p></div>
                      ) : preview ? (
                        <div className="flex flex-col items-center w-full">
                          {/* 图片与遮罩层 */}
                          <div className="relative inline-block max-w-full">
                            <img 
                              src={preview} 
                              alt="预览" 
                              className={`max-h-96 rounded-xl transition-all ${error ? 'opacity-40' : ''}`} 
                            />
                            
                            {isCropping && (
                              <ImageCropperOverlay ref={cropperRef} />
                            )}

                            {error && (
                              <button onClick={(e) => { e.stopPropagation(); handleConvert(e); }} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 rounded-xl group/retry z-10">
                                <div className="w-16 h-16 rounded-full bg-[#f9cf00]/20 border-2 border-[#f9cf00] flex items-center justify-center"><RefreshCw className="w-7 h-7 text-[#f9cf00]" /></div>
                                <span className="text-white font-medium">点击重试</span>
                              </button>
                            )}

                            
                          </div>

                          {/* 外部操作按钮：完全在图片流之外 */}
                          {isCropping && (
                            <div className="flex items-center gap-4 mt-6">
                              <button 
                                onClick={(e) => { e.stopPropagation(); setIsCropping(false); }} 
                                className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
                              >
                                取消
                              </button>
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  const cropInfo = cropperRef.current?.getCrop();
                                  if (!cropInfo || !file || !preview) return;
                                  
                                  const img = new Image();
                                  img.src = preview;
                                  img.onload = () => {
                                    const canvas = document.createElement('canvas');
                                    canvas.width = img.naturalWidth * cropInfo.w;
                                    canvas.height = img.naturalHeight * cropInfo.h;
                                    const ctx = canvas.getContext('2d');
                                    if (!ctx) return;
                                    ctx.drawImage(
                                      img, 
                                      img.naturalWidth * cropInfo.x, 
                                      img.naturalHeight * cropInfo.y, 
                                      img.naturalWidth * cropInfo.w, 
                                      img.naturalHeight * cropInfo.h, 
                                      0, 0, canvas.width, canvas.height
                                    );
                                    canvas.toBlob((blob) => {
                                      if (!blob) return;
                                      const newFile = new File([blob], file.name, { type: file.type });
                                      setFile(newFile);
                                      setPreview(URL.createObjectURL(newFile));
                                      setIsCropping(false);
                                    }, file.type, 0.95);
                                  };
                                }} 
                                className="px-6 py-2 rounded-xl bg-[#f9cf00] text-black font-bold text-sm shadow-md hover:bg-[#e6bf00] transition-colors"
                              >
                                应用裁剪
                              </button>
                            </div>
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
                      <div className="flex flex-col md:flex-row items-start md:items-center gap-3 flex-wrap">
                        <EngineSelector value={engine} onChange={setEngine} />
                        {engine === 'supersvg' && <SupersvgModeSelector value={svgMode} onChange={setSvgMode} />}
                        {engine === 'supersvg' && <SupersvgTileSelector value={tile} onChange={setTile} />}
                      </div>
                      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 md:ml-auto w-full md:w-auto">
                        <button onClick={handleConvert} disabled={loading || !file || !!error || (engine === 'supersvg' && gpuStatus !== 'online')} className="btn-primary w-full md:w-auto justify-center">
                          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> 转换中</> : <>开始生成 <ArrowRight className="w-4 h-4" /></>}
                        </button>
                      </div>
                    </div>
                    {error && <div className="mt-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">{error}</div>}
                  </div>
                </div>
                <ImageInfoPanel file={file} engine={engine} modeLabel={engine === 'supersvg' ? SUPERSVG_MODES[svgMode].label : MODES[mode].label} estimate={engine === 'supersvg' ? SUPERSVG_MODES[svgMode].estimate : MODES[mode].estimate} params={engine === 'supersvg' ? { path_num: SUPERSVG_MODES[svgMode].path_num } : undefined} customParams={engine === 'vtracer' ? customParams : undefined} onParamChange={(k, v) => { setCustomParams(prev => ({ ...prev, [k]: v })); setIsCustomMode(true); }} onResetParams={() => { setCustomParams({ ...MODES[mode].params }); setIsCustomMode(false); }} mode={mode} modes={MODES} onModeChange={(v) => { setMode(v as ModeKey); setCustomParams({ ...MODES[v as ModeKey].params }); setIsCustomMode(false); }} usePreprocess={usePreprocess} onTogglePreprocess={setUsePreprocess}
                onCrop={() => {
                  // 简单的提示，或者你可以在这里调用裁剪组件
                  toast.info('裁剪功能开发中，您可以点击右上角重新上传裁剪好的图片');
                }} />
              </div>
            ) : (
              <div className={file ? 'grid md:grid-cols-[1fr_300px] gap-6 items-start' : ''}>
                <div className="glass-card p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-3">
                      <h2 className="text-xl font-semibold">转换结果</h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#f9cf00]/15 border border-[#f9cf00]/40 text-[#f9cf00] text-xs font-medium">{engine === 'supersvg' ? `SuperSVG · ${SUPERSVG_MODES[svgMode].label}` : MODES[mode].label}</span>
                    </div>
                    <div className="flex items-center gap-3 justify-end">
                      <button onClick={(e) => { e.stopPropagation(); setResult(null); }} className="text-sm text-[#f9cf00]/80 hover:text-[#f9cf00] transition-colors flex items-center gap-1.5 font-medium"><Sparkles className="w-3.5 h-3.5" /> 重新转换</button>
                      <button onClick={clearAll} className="text-sm text-[#f2f2f2]/50 hover:text-[#f2f2f2] transition-colors flex items-center gap-1.5"><RefreshCw className="w-3.5 h-3.5" /> 转换新图片</button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col">
                      <p className="text-sm text-[#f2f2f2]/50 mb-3">原图</p>
                      <div className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group" style={{ aspectRatio: '16 / 9', contain: 'layout paint style' }} onClick={() => openViewer(assetUrl(result.originalUrl)!)}>
                        <img src={assetUrl(result.originalUrl)} alt="原图" decoding="async" className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>
                      </div>
                    </div>
                    <div className="flex flex-col">
                      <p className="text-sm text-[#f2f2f2]/50 mb-3">SVG</p>
                      <div className="relative rounded-xl overflow-hidden border border-white/10 bg-white/5 cursor-zoom-in group" style={{ aspectRatio: '16 / 9' }} onClick={() => openViewer(assetUrl(result.svgUrl)!, assetUrl(result.svgUrl)!)}>
                        <img src={assetUrl(result.svgUrl)} alt="SVG" decoding="async" onLoad={async () => { await genProgress.complete(); genProgress.close(); }} className="absolute inset-0 w-full h-full object-contain p-2 pointer-events-none select-none" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100"><ZoomIn className="w-6 h-6" /></div>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={handleDownloadSvg} disabled={downloading} className="btn-primary">{downloading ? <><Loader2 className="w-4 h-4 animate-spin" /> 下载中</> : <><Download className="w-4 h-4" /> 下载 SVG</>}</button>
                    <button onClick={handleSaveClick} disabled={saving || saved} className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed">{saving ? <><Loader2 className="w-4 h-4 animate-spin" /> 保存中</> : saved ? <><Check className="w-4 h-4" /> 已保存</> : <><Sparkles className="w-4 h-4" /> 保存到我的文件</>}</button>
                  </div>
                  {savedMsg && <div className="mt-3 px-4 py-2 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/30 text-[#f9cf00] text-sm text-center">{savedMsg}</div>}
                </div>
                <div className="sticky top-24 self-start h-fit">
                  <ResultStats result={result} file={file} engine={engine} modeLabel={engine === 'supersvg' ? SUPERSVG_MODES[svgMode].label : MODES[mode].label} inputInfo={null} />
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {tab === 'svg2png' && (
        <main className="min-h-[calc(100vh-64px)] py-6 px-4 md:py-12 md:px-6 relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />
          <div className="relative max-w-6xl mx-auto">
            <div className="text-center mb-6 md:mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-[#f2f2f2]/70 mb-4"><FileImage className="w-4 h-4 text-[#f9cf00]" /> SVG 位图导出</div>
              <h1 className="text-3xl md:text-4xl font-bold mb-3">SVG 转 PNG</h1>
              <p className="text-[#f2f2f2]/50">上传 SVG，导出为多倍分辨率位图</p>
            </div>
            <SvgToPngPanel initialSvgContent={initialSvgContent} initialName={initialSvgName} initialPreviewUrl={initialPreviewUrl} loadingInitialSvg={loadingInitialSvg} />
          </div>
        </main>
      )}

      {viewerSrc && <ImageViewer src={viewerSrc} alt="预览" downloadUrl={viewerDownload} onClose={() => setViewerSrc(null)} />}

      {/* 粒子进度条遮罩 */}
      {genProgress.visible && preview && (
        <div className="fixed inset-0 z-[200] bg-black/88 backdrop-blur-md flex flex-col items-center justify-center px-4">
          <div className="w-full max-w-[900px]" style={{ height: 'min(65vh, 600px)' }}>
            <ParticleProgress
              imageUrl={preview}
              progress={genProgress.progress}
              onRegatherComplete={handleRegatherComplete}
            />
          </div>
          <div className="mt-6 text-center">
            <p className="text-lg font-medium text-white mb-2">生成中... {Math.floor(genProgress.progress)}%</p>
            <p className="text-sm text-white/40 mb-4">{MODES[mode].label}模式 · 预计 {MODES[mode].estimate.replace('约 ', '')}</p>
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/10 border border-white/15 text-white/80 hover:bg-white/15 transition-colors text-sm"
            >
              <StopCircle className="w-4 h-4" /> 终止转换
            </button>
          </div>
        </div>
      )}

      <SaveNameDialog
        open={dialogMode !== null}
        defaultName={result ? (result.originalUrl?.split('/').pop()?.replace(/\.[^.]+$/, '') || 'result') + '.svg' : 'result.svg'}
        title={dialogMode === 'save' ? '保存到我的文件' : '下载 SVG'}
        confirmText={dialogMode === 'save' ? '保存' : '下载'}
        onConfirm={handleDialogConfirm}
        onCancel={() => setDialogMode(null)}
      />
      
      {/* 底部专业介绍 */}
      <PngFeatures />
    </>
  );
}
