'use client';

import { toast } from '@/lib/toast-store';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from '@/components/layout/header';
import { SaveNameDialog } from '@/components/save-name-dialog';
import { getApiBase, assetUrl } from '@/lib/api/client';
import { commitFile, saveSvg } from '@/lib/api/files';
import { getConversionById } from '@/lib/api/conversion';
import { downloadFile } from '@/lib/utils';
import { useGenerationProgress } from '@/hooks/use-generation-progress';
import {
  generateWordAsImage,
  checkWordAsImageHealth,
  type WordAsImageParams,
  type WordAsImageResponse,
} from '@/lib/api/word-as-image';
import {
  Type,
  Loader2,
  Download,
  Check,
  Sparkles,
  RefreshCw,
  StopCircle,
  Dices,
  ListFilter,
  Wand2,
} from 'lucide-react';

const FONTS = [
  'Bell MT',
  'DeliusUnicase-Regular',
  'HobeauxRococeaux-Sherman',
  'IndieFlower-Regular',
  'JosefinSans-Light',
  'KaushanScript-Regular',
  'LuckiestGuy-Regular',
  'Noteworthy-Bold',
  'Quicksand',
  'Saira-Regular',
] as const;

const DEFAULT_FONT = 'KaushanScript-Regular';
const DEFAULT_NUM_ITER = 500;
const DEFAULT_PROMPT_SUFFIX = 'minimal flat 2d vector. lineal color. trending on artstation';

const EXAMPLES = [
  { word: 'BUNNY', concept: 'BUNNY', letter: 'Y', font: 'KaushanScript-Regular' },
  { word: 'NATURE', concept: 'LEAVES', letter: 'T', font: 'HobeauxRococeaux-Sherman' },
  { word: 'HAPPY', concept: 'SMILE', letter: 'A', font: 'LuckiestGuy-Regular' },
];

const STAGE_LABELS: Record<string, string> = {
  preparing: '准备中',
  optimizing: '字形优化中',
  rendering: '渲染中',
  done: '完成',
};

type ServiceStatus = 'checking' | 'online' | 'offline';

export default function WordAsImagePage() {
  const [word, setWord] = useState('');
  const [concept, setConcept] = useState('');
  const [letter, setLetter] = useState('');
  const [font, setFont] = useState<string>(DEFAULT_FONT);
  const [seed, setSeed] = useState(0);
  const [numIter, setNumIter] = useState(DEFAULT_NUM_ITER);
  const [promptSuffix, setPromptSuffix] = useState(DEFAULT_PROMPT_SUFFIX);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [serviceStatus, setServiceStatus] = useState<ServiceStatus>('checking');
  const [result, setResult] = useState<WordAsImageResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [dialogMode, setDialogMode] = useState<'download' | 'save' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const genProgress = useGenerationProgress();
  const [stage, setStage] = useState('preparing');
  const abortRef = useRef<AbortController | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const taskIdRef = useRef<string | null>(null);

  const effectiveConcept = concept.trim() || word.trim();
  const letterChips = useMemo(
    () => Array.from(new Set(word.split(''))).filter((c) => c.trim() !== ''),
    [word]
  );

  useEffect(() => {
    let cancelled = false;
    setServiceStatus('checking');
    checkWordAsImageHealth()
      .then((r) => !cancelled && setServiceStatus(r.available ? 'online' : 'offline'))
      .catch(() => !cancelled && setServiceStatus('offline'));
    return () => {
      cancelled = true;
    };
  }, []);

  const cleanup = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sseRef.current?.close();
    sseRef.current = null;
    taskIdRef.current = null;
  }, []);

  const handleCancel = () => {
    cleanup();
    genProgress.close();
    setLoading(false);
  };

  const resetAll = () => {
    cleanup();
    genProgress.close();
    setLoading(false);
    setResult(null);
    setError('');
    setSaved(false);
  };

  const applyExample = (ex: (typeof EXAMPLES)[number]) => {
    resetAll();
    setWord(ex.word);
    setConcept(ex.concept);
    setLetter(ex.letter);
    setFont(ex.font);
    setSeed(0);
  };

  const handleGenerate = async () => {
    const w = word.trim();
    if (!w) return setError('请输入要渲染的单词');
    if (!letter) return setError('请选择要变形的字母');
    if (!w.includes(letter)) return setError(`字母「${letter}」不在单词「${w}」中`);

    cleanup();
    setError('');
    setResult(null);
    setSaved(false);
    setStage('preparing');
    await genProgress.start();

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    const taskId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    taskIdRef.current = taskId;

    const params: WordAsImageParams = {
      word: w,
      semanticConcept: effectiveConcept.trim() || w,
      optimizedLetter: letter,
      font,
      seed,
      numIter,
      promptSuffix: promptSuffix.trim(),
    };

    try {
      const res = await generateWordAsImage(params, taskId, controller.signal);
      if (taskIdRef.current !== taskId) return;

      if (res.status === 'success') {
        setResult(res);
        setLoading(false);
        await genProgress.complete();
        genProgress.close();
        return;
      }

      if (res.status === 'processing' && res.conversionId) {
        const sse = new EventSource(`${getApiBase()}/api/sse/progress/${taskId}`);
        sseRef.current = sse;

        sse.addEventListener('progress', async (e) => {
          if (taskIdRef.current !== taskId) return;
          const data = JSON.parse(e.data);
          if (typeof data.percent === 'number') genProgress.setExternalProgress(data.percent);
          if (data.stage) setStage(data.stage);
          if (data.percent === 100 || data.stage === 'done') {
            sse.close();
            try {
              const pollRes = await getConversionById(res.conversionId!);
              if (taskIdRef.current !== taskId) return;
              if (pollRes.status === 'success' && pollRes.resultUrl) {
                setResult({ ...res, ...pollRes, status: 'success', svgUrl: pollRes.resultUrl });
                setLoading(false);
                await genProgress.complete();
                genProgress.close();
              } else {
                setError(pollRes.errorMessage || '生成失败');
                genProgress.close();
                setLoading(false);
              }
            } catch {
              setError('拉取结果失败');
              genProgress.close();
              setLoading(false);
            }
          }
        });

        sse.addEventListener('error', () => {
          if (taskIdRef.current !== taskId) return;
          setError('与服务器连接断开');
          sse.close();
          genProgress.close();
          setLoading(false);
        });
        return;
      }

      setError(res.message || '生成失败');
      genProgress.close();
      setLoading(false);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : '生成失败');
      genProgress.close();
      setLoading(false);
    }
  };

  const resultName = (word.trim() || 'word-as-image').toLowerCase();

  const handleDialogConfirm = async (finalName: string) => {
    if (!result?.svgUrl) return;
    const mode = dialogMode;
    setDialogMode(null);
    const name = finalName.endsWith('.svg') ? finalName : `${finalName}.svg`;

    if (mode === 'download') {
      await downloadFile(assetUrl(result.svgUrl), name);
      return;
    }

    setSaving(true);
    try {
      if (result.fileId) {
        await commitFile(result.fileId, name);
      } else {
        const res = await fetch(assetUrl(result.svgUrl));
        await saveSvg(name, await res.text());
      }
      setSaved(true);
      toast.success('已保存到我的文件');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:border-[#f9cf00]/50 transition-colors';
  const labelClass = 'block text-sm text-white/60 mb-2';
  const genDisabled = loading || !word.trim() || !letter || serviceStatus !== 'online';

  return (
    <>
      <Header />

      <main className="min-h-[calc(100vh-64px)] py-8 px-4 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#f9cf00]/5 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative max-w-5xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-white/60 mb-4">
              <Sparkles className="w-4 h-4 text-[#f9cf00]" /> Word-As-Image 语义排版（云 GPU）
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3 text-white">语义排版</h1>
            <p className="text-white/50">
              输入一个单词，让字母自动变形去表达它的含义，同时保持可读性与字体风格。
            </p>
          </div>

          {!result ? (
            <div className="grid md:grid-cols-[1fr_320px] gap-6 items-start">
              <div className="glass-card rounded-2xl p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#f9cf00]/15 flex items-center justify-center border border-[#f9cf00]/30">
                      <Type className="w-5 h-5 text-[#f9cf00]" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-white">创作参数</h2>
                      <p className="text-xs text-white/40">填写单词并选中要变形的字母</p>
                    </div>
                  </div>
                  {serviceStatus === 'checking' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/60 text-xs">
                      <Loader2 className="w-3 h-3 animate-spin" /> 检测中…
                    </span>
                  )}
                  {serviceStatus === 'online' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs">
                      <Check className="w-3 h-3" /> 云 GPU 已就绪
                    </span>
                  )}
                  {serviceStatus === 'offline' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                      云机服务未就绪
                    </span>
                  )}
                </div>

                <div className="space-y-5">
                  <div>
                    <label className={labelClass}>单词</label>
                    <input
                      className={inputClass}
                      placeholder="例如 BUNNY"
                      value={word}
                      maxLength={20}
                      onChange={(e) => {
                        setWord(e.target.value);
                        if (letter && !e.target.value.includes(letter)) setLetter('');
                      }}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>要变形的字母</label>
                    {letterChips.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {letterChips.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setLetter(c)}
                            className={`w-11 h-11 rounded-xl text-lg font-bold border transition-all ${
                              c === letter
                                ? 'bg-[#f9cf00] text-black border-[#f9cf00] scale-110'
                                : 'bg-white/5 text-white border-white/10 hover:bg-white/10'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white/30">
                        输入单词后，这里会出现可选择的字母
                      </div>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>语义概念（默认同单词）</label>
                    <input
                      className={inputClass}
                      placeholder="例如 BUNNY，或 LEAVES 等更具体的概念"
                      value={concept}
                      maxLength={40}
                      onChange={(e) => setConcept(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>字体</label>
                    <div className="relative">
                      <select
                        className={`${inputClass} appearance-none pr-10`}
                        value={font}
                        onChange={(e) => setFont(e.target.value)}
                      >
                        {FONTS.map((f) => (
                          <option key={f} value={f} className="bg-[#15161a]">
                            {f}
                          </option>
                        ))}
                      </select>
                      <ListFilter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>
                      <span className="inline-flex items-center gap-1.5">
                        <Dices className="w-3.5 h-3.5" /> 随机种子
                      </span>
                    </label>
                    <input
                      type="number"
                      className={inputClass}
                      value={seed}
                      onChange={(e) => setSeed(Number(e.target.value) || 0)}
                    />
                  </div>

                  <div className="rounded-xl bg-white/[0.03] border border-white/10 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="w-full flex items-center justify-between px-4 py-3 text-sm text-white/70 hover:text-white transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Wand2 className="w-4 h-4 text-[#f9cf00]" /> 高级设置
                      </span>
                      <span className="text-white/40">{showAdvanced ? '收起' : '展开'}</span>
                    </button>
                    {showAdvanced && (
                      <div className="px-4 pb-4 space-y-4 border-t border-white/10 pt-4">
                        <div>
                          <label className={labelClass}>优化迭代次数（越大越精细、越慢）</label>
                          <input
                            type="number"
                            min={100}
                            max={1000}
                            className={inputClass}
                            value={numIter}
                            onChange={(e) =>
                              setNumIter(
                                Math.max(100, Math.min(1000, Number(e.target.value) || DEFAULT_NUM_ITER))
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelClass}>提示词后缀</label>
                          <input
                            className={inputClass}
                            value={promptSuffix}
                            onChange={(e) => setPromptSuffix(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {error && (
                    <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">
                      {error}
                    </div>
                  )}

                  <button
                    onClick={handleGenerate}
                    disabled={genDisabled}
                    className="btn-primary w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> 生成中…
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" /> 开始生成
                      </>
                    )}
                  </button>

                  {serviceStatus === 'offline' && (
                    <p className="text-xs text-center text-white/40">
                      云机 GPU 服务暂未就绪，请确认云机已开机且隧道已建立。
                    </p>
                  )}
                </div>
              </div>

              <div className="glass-card rounded-2xl p-6 sticky top-24 self-start h-fit">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#f9cf00]" /> 试一试
                </h3>
                <div className="space-y-3">
                  {EXAMPLES.map((ex) => (
                    <button
                      key={`${ex.word}-${ex.letter}`}
                      type="button"
                      onClick={() => applyExample(ex)}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 transition-colors text-left"
                    >
                      <div>
                        <div className="text-white font-semibold">{ex.word}</div>
                        <div className="text-xs text-white/40">
                          {ex.concept === ex.word ? ex.concept : `${ex.word} → ${ex.concept}`}
                        </div>
                      </div>
                      <span className="w-8 h-8 rounded-lg bg-[#f9cf00]/15 text-[#f9cf00] font-bold flex items-center justify-center border border-[#f9cf00]/30">
                        {ex.letter}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-4 text-xs text-white/35 leading-relaxed">
                  语义排版会把选中字母的轮廓做可微优化，在保持字形可读性的前提下融入语义。单次生成约需 1-3 分钟。
                </p>
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-2xl p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#f9cf00]/15 flex items-center justify-center border border-[#f9cf00]/30">
                    <Check className="w-5 h-5 text-[#f9cf00]" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-white">生成结果</h2>
                    <p className="text-xs text-white/40">
                      {word} · {letter} · {font}
                    </p>
                  </div>
                </div>
                <button
                  onClick={resetAll}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-sm text-white/80 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" /> 重新创作
                </button>
              </div>

              {result.svgUrl && (
                <div className="rounded-xl bg-white p-6 flex items-center justify-center min-h-[280px] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={assetUrl(result.svgUrl)}
                    alt={`${word} 语义排版结果`}
                    className="max-w-full max-h-[60vh] object-contain"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-3 mt-6">
                <button
                  onClick={() => setDialogMode('download')}
                  className="btn-secondary inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> 下载 SVG
                </button>
                <button
                  onClick={() => setDialogMode('save')}
                  disabled={saving}
                  className="btn-primary inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saved ? (
                    <>
                      <Check className="w-4 h-4" /> 已保存
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" /> 保存到我的文件
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* 生成进度遮罩 */}
      {genProgress.visible && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center">
          <div className="w-[min(420px,90vw)] rounded-2xl bg-[#15161a] border border-white/10 p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#f9cf00]/15 border border-[#f9cf00]/30 flex items-center justify-center">
                <Type className="w-5 h-5 text-[#f9cf00]" />
              </div>
              <div>
                <p className="font-semibold text-white">语义排版生成中…</p>
                <p className="text-xs text-white/40">
                  {STAGE_LABELS[stage] || '处理中'} · {word}「{letter}」
                </p>
              </div>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#f9cf00] transition-all duration-300"
                style={{ width: `${Math.min(100, genProgress.progress)}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-sm text-white/50">已优化 {Math.min(100, genProgress.progress)}%</span>
              <button
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-white transition-colors"
              >
                <StopCircle className="w-4 h-4" /> 终止
              </button>
            </div>
          </div>
        </div>
      )}

      <SaveNameDialog
        open={dialogMode !== null}
        defaultName={`${resultName}.svg`}
        title={dialogMode === 'download' ? '下载 SVG' : '保存到我的文件'}
        confirmText={dialogMode === 'download' ? '下载' : '保存'}
        onConfirm={handleDialogConfirm}
        onCancel={() => setDialogMode(null)}
      />
    </>
  );
}
