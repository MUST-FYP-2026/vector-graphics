'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useBackgroundStore, type BackgroundParams } from '@/stores/background-store';
import { AttractorBackground } from './attractor-background';
import { SYSTEM_KEYS } from './attractor-engine';
import {
  X, RotateCcw, Save, Trash2, Power, ChevronDown, Star,
  AlertCircle, Info, Camera,
} from 'lucide-react';

const SLOT_COUNT = 20;

const SYSTEM_LABELS: Record<string, string> = {
  'Chen-Lee': 'Chen-Lee',
  'Lorenz': 'Lorenz',
  'Rikitake': 'Rikitake',
  'Thomas': 'Thomas',
  'Halvorsen': 'Halvorsen',
  'Dadras': 'Dadras',
  'Wang': 'Wang',
  'Rössler': 'Rössler',
  'Three-Scroll': 'Three-Scroll',
  'TSUCS2': 'TSUCS2',
  'Burke-Shaw': 'Burke-Shaw',
  'Chua': 'Chua 四涡卷',
  'Sakarya': 'Sakarya',
  'Tigan': 'Tigan',
  'Bouali': 'Bouali',
  'Qi-FourWing': 'Qi 四翼',
  'Moore-Spiegel': 'Moore-Spiegel',
  'Chua-DoubleScroll': 'Chua 双涡卷',
  'Sprott-A': 'Sprott A',
  'Sprott-C': 'Sprott C',
  'Sprott-E': 'Sprott E',
  'Sprott-F': 'Sprott F',
  'Sprott-G': 'Sprott G',
};

export function BackgroundSettings() {
  const drawerOpen = useBackgroundStore((s) => s.drawerOpen);
  const closeDrawer = useBackgroundStore((s) => s.closeDrawer);
  const draft = useBackgroundStore((s) => s.draft);
  const setDraft = useBackgroundStore((s) => s.setDraft);
  const applyDraft = useBackgroundStore((s) => s.applyDraft);
  const saveDraft = useBackgroundStore((s) => s.saveDraft);
  const discardDraft = useBackgroundStore((s) => s.discardDraft);
  const saveAsSystemDefault = useBackgroundStore((s) => s.saveAsSystemDefault);
  const applySystemDefault = useBackgroundStore((s) => s.applySystemDefault);
  const reset = useBackgroundStore((s) => s.reset);
  const loadedFromStoredDraft = useBackgroundStore((s) => s.loadedFromStoredDraft);

  const [sysExpanded, setSysExpanded] = useState(false);
  const [toast, setToast] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [slotRefresh, setSlotRefresh] = useState(0);

  // 粒子数本地缓冲（debounce 300ms）
  const [particleLocal, setParticleLocal] = useState<number>(draft?.particleCount ?? 4);
  const particleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 同步：draft 变化（例如切系统）时刷新本地粒子数
  useEffect(() => {
    if (!draft) return;
    setParticleLocal(draft.particleCount);
  }, [draft?.particleCount, draft?.systemKey]);

  // 清理 timer
  useEffect(() => {
    return () => {
      if (particleTimerRef.current) clearTimeout(particleTimerRef.current);
    };
  }, []);

  // 修改粒子数：本地立即更新，debounce 300ms 后写入 draft
  const handleParticleChange = (v: number) => {
    setParticleLocal(v);
    if (particleTimerRef.current) clearTimeout(particleTimerRef.current);
    particleTimerRef.current = setTimeout(() => {
      setDraft({ particleCount: v });
    }, 300);
  };

  // ESC
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmOpen) setConfirmOpen(false);
        else handleTryClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen, confirmOpen]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 1500);
    return () => clearTimeout(t);
  }, [toast]);

  const handleTryClose = useCallback(() => {
    const store = useBackgroundStore.getState();
    if (store.hasUnsavedChanges()) {
      setConfirmOpen(true);
    } else {
      closeDrawer();
    }
  }, [closeDrawer]);

  // ==================== 存档槽 ====================
  const getSlotKey = (slot: number, sysKey: string) => `attractor_bg_${sysKey}_slot_${slot}`;

  const saveSlot = (slot: number) => {
    if (!draft) return;
    const key = getSlotKey(slot, draft.systemKey);
    try {
      localStorage.setItem(key, JSON.stringify({ ...draft, timestamp: Date.now() }));
      setToast(`已保存到槽 ${slot + 1}`);
      setSlotRefresh((v) => v + 1);
    } catch {
      setToast('保存失败');
    }
  };

  const loadSlot = (slot: number) => {
    if (!draft) return;
    const key = getSlotKey(slot, draft.systemKey);
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const data = JSON.parse(raw) as BackgroundParams;
      setDraft({ ...data, systemKey: draft.systemKey });
      setToast(`已加载槽 ${slot + 1}`);
    } catch {
      setToast('加载失败');
    }
  };

  const clearSlot = (slot: number) => {
    if (!draft) return;
    const key = getSlotKey(slot, draft.systemKey);
    localStorage.removeItem(key);
    setToast(`槽 ${slot + 1} 已清空`);
    setSlotRefresh((v) => v + 1);
  };

  const getSlotTimestamp = (slot: number): number | null => {
    if (!draft) return null;
    const key = getSlotKey(slot, draft.systemKey);
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw).timestamp ?? null;
    } catch {
      return null;
    }
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  if (!drawerOpen || !draft) return null;

  const hasChanges = useBackgroundStore.getState().hasUnsavedChanges();

  return (
    <>
      <div className="fixed inset-0 z-[60] flex justify-end">
        <div
          className="absolute inset-0 bg-white/90 dark:bg-black/50 backdrop-blur-sm"
          onClick={handleTryClose}
        />

        <div className="relative w-full max-w-md h-full bg-white/95 dark:bg-card backdrop-blur-xl border-l border-gray-200 dark:border-border shadow-2xl overflow-y-auto bg-drawer-enter">
          {/* 头部 */}
          <div className="sticky top-0 z-20 bg-white/95 dark:bg-card backdrop-blur-xl border-b border-gray-200 dark:border-border">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-lg font-semibold">背景设置</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDraft({ enabled: !draft.enabled })}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    draft.enabled
                      ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/40 text-[#f9cf00]'
                      : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/50'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {draft.enabled ? '已开启' : '已关闭'}
                </button>
                <button
                  onClick={handleTryClose}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-foreground/60 hover:text-foreground transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {loadedFromStoredDraft && (
              <div className="flex items-center gap-2 px-5 py-2 bg-blue-500/10 border-t border-blue-500/20 text-blue-300 text-xs">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>草稿已加载（上次退出时未应用的参数）</span>
              </div>
            )}

            {hasChanges && !loadedFromStoredDraft && (
              <div className="flex items-center gap-2 px-5 py-2 bg-[#f9cf00]/10 border-t border-[#f9cf00]/20 text-[#f9cf00] text-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>有未保存的修改</span>
              </div>
            )}
          </div>

          {/* 实时预览 */}
          <div className="px-5 pt-5">
            <div className="text-xs text-foreground/60 mb-2">实时预览</div>
            <div
              className="rounded-xl overflow-hidden border border-gray-200 dark:border-border relative"
              style={{ height: 160, position: 'relative' }}
            >
              <AttractorBackground
                overrideParams={draft}
                lowQuality
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  zIndex: 0,
                  display: draft.enabled ? 'block' : 'none',
                }}
              />
              {!draft.enabled && (
                <div className="absolute inset-0 flex items-center justify-center text-foreground/40 text-xs">
                  背景已关闭
                </div>
              )}
            </div>
          </div>

          {/* 内容 */}
          <div className="p-5 space-y-6">
            {/* 吸引子系统 */}
            <section>
              <button
                onClick={() => setSysExpanded((v) => !v)}
                className="w-full flex items-center justify-between mb-3 text-sm font-medium text-foreground/80 hover:text-foreground transition-colors"
              >
                <span>吸引子系统</span>
                <span className="flex items-center gap-1.5 text-xs text-[#f9cf00]">
                  {SYSTEM_LABELS[draft.systemKey] || draft.systemKey}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${sysExpanded ? 'rotate-180' : ''}`} />
                </span>
              </button>

              {sysExpanded && (
                <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                  {SYSTEM_KEYS.map((key) => {
                    const active = draft.systemKey === key;
                    return (
                      <button
                        key={key}
                        onClick={() => setDraft({ systemKey: key })}
                        className={`px-3 py-2 rounded-lg text-xs transition-colors text-left truncate ${
                          active
                            ? 'bg-[#f9cf00]/15 border border-[#f9cf00]/40 text-[#f9cf00]'
                            : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/70 hover:bg-white/10'
                        }`}
                      >
                        {SYSTEM_LABELS[key] || key}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={applySystemDefault}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white/5 border border-gray-200 dark:border-border text-xs text-foreground/70 hover:bg-white/10 transition-colors"
                >
                  应用该系统内置默认
                </button>
                <button
                  onClick={() => {
                    saveAsSystemDefault();
                    setToast('已保存为该系统默认');
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f9cf00]/10 border border-[#f9cf00]/40 text-xs text-[#f9cf00] hover:bg-[#f9cf00]/20 transition-colors"
                >
                  <Star className="w-3 h-3" />
                  设为该系统默认
                </button>
              </div>
            </section>

            {/* 参数 */}
            <section className="space-y-4">
              <div className="text-sm font-medium text-foreground/80">参数调节</div>

              {/* 粒子数目 —— 用 debounce 版 */}
              <SliderInput
                label="粒子数目"
                min={1} max={200} step={1}
                value={particleLocal}
                onChange={handleParticleChange}
              />
              <SliderInput
                label="粒子大小"
                min={0.1} max={2} step={0.05}
                value={draft.dotSize}
                decimals={2}
                onChange={(v) => setDraft({ dotSize: v })}
              />
              <SliderInput
                label="轨迹分化"
                min={0} max={0.3} step={0.005}
                value={draft.divergeAmt}
                decimals={3}
                onChange={(v) => setDraft({ divergeAmt: v })}
              />
              <SliderInput
                label="运动速度"
                min={0} max={0.1} step={0.001}
                value={draft.speedMul}
                decimals={4}
                suffix="×"
                onChange={(v) => setDraft({ speedMul: v })}
              />
              <SliderInput
                label="轨迹长度"
                min={500} max={16000} step={500}
                value={draft.trailLength}
                onChange={(v) => setDraft({ trailLength: v })}
              />
              <SliderInput
                label="轨迹透明度"
                min={0.1} max={1} step={0.05}
                value={draft.trailOpacity}
                decimals={2}
                onChange={(v) => setDraft({ trailOpacity: v })}
              />
              <SliderInput
                label="反向比例"
                min={0} max={1} step={0.05}
                value={draft.reverseRatio}
                decimals={2}
                accent="cyan"
                onChange={(v) => setDraft({ reverseRatio: v })}
              />
              <SliderInput
                label="背景亮度"
                min={0.1} max={3} step={0.05}
                value={draft.bgBrightness}
                decimals={2}
                accent="cyan"
                onChange={(v) => setDraft({ bgBrightness: v })}
              />
              <SliderInput
                label="轨迹亮度"
                min={0.1} max={3} step={0.05}
                value={draft.trailBrightness}
                decimals={2}
                accent="cyan"
                onChange={(v) => setDraft({ trailBrightness: v })}
              />

              {/* 相机距离倍率 */}
              <div>
                <SliderInput
                  label="相机距离"
                  min={0.3} max={3.0} step={0.05}
                  value={draft.camDist}
                  decimals={2}
                  suffix="×"
                  accent="cyan"
                  onChange={(v) => setDraft({ camDist: v })}
                />
                <div className="flex items-center justify-between mt-1 text-[10px] text-foreground/40 px-24">
                  <span>← 近</span>
                  <span className="text-[#f9cf00]/60">
                    <Camera className="w-3 h-3 inline mr-0.5" />
                    1.0 = 默认
                  </span>
                  <span>远 →</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex-0 basis-24 text-xs text-foreground/80 dark:text-[#f9cf00]/70">跟随视角</span>
                <button
                  onClick={() => setDraft({ followMode: !draft.followMode })}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    draft.followMode
                      ? 'bg-[#f9cf00]/20 border border-[#f9cf00]/50 text-[#f9cf00] font-medium'
                      : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/60'
                  }`}
                >
                  {draft.followMode ? '开启' : '关闭'}
                </button>
              </div>
              {draft.followMode && (
                <SliderInput
                  label="跟随粒子"
                  min={0} max={Math.max(0, draft.particleCount - 1)} step={1}
                  value={Math.min(draft.followIdx, draft.particleCount - 1)}
                  displayValue={String(Math.min(draft.followIdx, draft.particleCount - 1) + 1)}
                  accent="cyan"
                  onChange={(v) => setDraft({ followIdx: v })}
                />
              )}
            </section>

            {/* 性能 */}
            <section className="space-y-4">
              <div className="text-sm font-medium text-foreground/80">性能</div>

              {/* 暂停轨迹 */}
              <div className="flex items-center gap-3">
                <span className="flex-0 basis-24 text-xs text-foreground/80 dark:text-[#f9cf00]/70">暂停轨迹</span>
                <button
                  onClick={() => setDraft({ paused: !draft.paused })}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    draft.paused
                      ? 'bg-[#f9cf00]/20 border border-[#f9cf00]/50 text-[#f9cf00] font-medium'
                      : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/60'
                  }`}
                >
                  {draft.paused ? '已暂停' : '运行中'}
                </button>
              </div>
              <p className="text-[10px] text-foreground/40 leading-relaxed">
                暂停后粒子不再推进，但相机旋转 / 星星 / 极光继续动。
              </p>

              {/* 帧率 */}
              <div className="flex items-center gap-3">
                <span className="flex-0 basis-24 text-xs text-foreground/80 dark:text-[#f9cf00]/70">帧率</span>
                <div className="flex-1 flex gap-1.5">
                  {[60, 30, 0].map((fps) => (
                    <button
                      key={fps}
                      onClick={() => setDraft({ targetFps: fps })}
                      className={`flex-1 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                        draft.targetFps === fps
                          ? 'bg-[#f9cf00]/20 border border-[#f9cf00]/50 text-[#f9cf00] font-medium'
                          : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/60 hover:bg-white/10'
                      }`}
                    >
                      {fps === 0 ? '关' : fps + 'fps'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 抗锯齿 */}
              <div className="flex items-center gap-3">
                <span className="flex-0 basis-24 text-xs text-foreground/80 dark:text-[#f9cf00]/70">抗锯齿</span>
                <button
                  onClick={() => setDraft({ antialias: !draft.antialias })}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    draft.antialias
                      ? 'bg-[#f9cf00]/20 border border-[#f9cf00]/50 text-[#f9cf00] font-medium'
                      : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/60'
                  }`}
                >
                  {draft.antialias ? '开启' : '关闭'}
                </button>
              </div>

              {/* 像素比 */}
              <div className="flex items-center gap-3">
                <span className="flex-0 basis-24 text-xs text-foreground/80 dark:text-[#f9cf00]/70">像素比</span>
                <div className="flex-1 flex gap-1.5">
                  {[1.0, 1.5, 2.0].map((pr) => (
                    <button
                      key={pr}
                      onClick={() => setDraft({ pixelRatio: pr })}
                      className={`flex-1 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                        draft.pixelRatio === pr
                          ? 'bg-[#f9cf00]/20 border border-[#f9cf00]/50 text-[#f9cf00] font-medium'
                          : 'bg-white/5 border border-gray-200 dark:border-border text-foreground/60 hover:bg-white/10'
                      }`}
                    >
                      {pr.toFixed(1)}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[10px] text-foreground/40 leading-relaxed">
                帧率越低越省电。抗锯齿和像素比调整需要重建背景，会闪一下。
              </p>
            </section>

            {/* 存档 */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-medium text-foreground/80">存档槽（{SLOT_COUNT} 个）</div>
                <div className="text-xs text-foreground/40">
                  当前系统：{SYSTEM_LABELS[draft.systemKey] || draft.systemKey}
                </div>
              </div>
              <div key={slotRefresh} className="grid grid-cols-2 gap-2">
                {Array.from({ length: SLOT_COUNT }).map((_, i) => {
                  const ts = getSlotTimestamp(i);
                  const isEmpty = !ts;
                  return (
                    <div
                      key={i}
                      className={`flex flex-col gap-1 px-2.5 py-2 rounded-lg border transition-colors ${
                        isEmpty ? 'bg-white/3 border-gray-200 dark:border-border' : 'bg-white/5 border-gray-200 dark:border-border'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#f9cf00] font-bold text-xs w-4 text-center">
                          {i + 1}
                        </span>
                        <span className={`flex-1 text-[10px] truncate ${isEmpty ? 'text-foreground/25 italic' : 'text-foreground/60'}`}>
                          {ts ? formatTime(ts) : '空'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => saveSlot(i)}
                          className="flex-1 p-1 rounded hover:bg-[#f9cf00]/20 text-foreground/60 hover:text-[#f9cf00] transition-colors"
                          title="保存"
                        >
                          <Save className="w-3 h-3 mx-auto" />
                        </button>
                        <button
                          onClick={() => loadSlot(i)}
                          disabled={isEmpty}
                          className="flex-1 px-1.5 py-1 rounded text-[10px] border border-gray-200 dark:border-border text-foreground/60 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          读
                        </button>
                        <button
                          onClick={() => clearSlot(i)}
                          disabled={isEmpty}
                          className="p-1 rounded hover:bg-red-500/20 text-foreground/60 hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          title="清空"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 底部操作 */}
          <div className="sticky bottom-0 z-10 bg-white dark:bg-card backdrop-blur-xl border-t border-gray-200 dark:border-border px-5 py-4 space-y-3">
            <button
              onClick={() => {
                if (confirm('恢复出厂设置？当前所有参数会重置。')) {
                  reset();
                  setToast('已恢复默认');
                }
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-gray-200 dark:border-border hover:bg-white/10 text-sm text-foreground/60 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              恢复出厂设置
            </button>

            <button
              onClick={() => {
                applyDraft();
                setToast('已应用');
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#f9cf00] text-black font-medium text-sm hover:bg-[#e6bf00] transition-colors"
            >
              <Save className="w-4 h-4" />
              应用并保存
            </button>
          </div>
        </div>
      </div>

      {/* 关闭确认对话框 —— 3 按钮 */}
      {confirmOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-white/90 dark:bg-black/60 backdrop-blur-sm px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#15161a] border border-gray-200 dark:border-border shadow-2xl p-6">
            <h3 className="text-base font-semibold mb-2">保存修改？</h3>
            <p className="text-sm text-foreground/60 mb-6 leading-relaxed">
              你对背景设置做了修改。
            </p>
            <div className="space-y-2">
              <button
                onClick={() => {
                  applyDraft();
                  setConfirmOpen(false);
                }}
                className="w-full px-4 py-2.5 rounded-lg bg-[#f9cf00] text-black font-medium text-sm hover:bg-[#e6bf00] transition-colors"
              >
                应用
              </button>
              <button
                onClick={() => {
                  saveDraft();
                  setConfirmOpen(false);
                }}
                className="w-full px-4 py-2.5 rounded-lg bg-white/5 border border-gray-200 dark:border-border hover:bg-white/10 text-sm text-foreground/80 transition-colors"
              >
                保存草稿
              </button>
              <button
                onClick={() => {
                  discardDraft();
                  setConfirmOpen(false);
                }}
                className="w-full px-4 py-2.5 rounded-lg bg-transparent border border-gray-200 dark:border-border hover:bg-white/5 text-sm text-foreground/60 transition-colors"
              >
                取消
              </button>
            </div>
            <p className="text-[10px] text-foreground/40 mt-4 leading-relaxed">
              应用：立即生效。<br />
              保存草稿：下次打开抽屉时恢复，主背景不变。<br />
              取消：放弃修改，主背景保持原样。
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[80] px-5 py-2.5 rounded-lg bg-[#f9cf00] text-black font-bold text-sm shadow-2xl">
          {toast}
        </div>
      )}
    </>
  );
}

/**
 * 带数字输入框的滑块。
 */
function SliderInput({
  label, min, max, step, value, onChange, accent, decimals, suffix, displayValue,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  accent?: 'cyan';
  decimals?: number;
  suffix?: string;
  displayValue?: string;
}) {
  // 本地输入缓冲（允许用户输入中）
  const [inputValue, setInputValue] = useState<string>(
    displayValue ?? (decimals != null ? value.toFixed(decimals) : String(value))
  );
  const [editing, setEditing] = useState(false);

  // 外部 value 变化时同步
  useEffect(() => {
    if (editing) return;
    setInputValue(displayValue ?? (decimals != null ? value.toFixed(decimals) : String(value)));
  }, [value, decimals, displayValue, editing]);

  const commit = () => {
    setEditing(false);
    const n = Number(inputValue);
    if (!isNaN(n)) {
      const clamped = Math.max(min, Math.min(max, n));
      onChange(clamped);
    } else {
      // 回滚
      setInputValue(displayValue ?? (decimals != null ? value.toFixed(decimals) : String(value)));
    }
  };

  return (
    <div className="flex items-center gap-3">
      <span className="flex-0 basis-24 text-xs text-foreground/80 dark:text-[#f9cf00]/70">{label}</span>
      <input
        type="range"
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 h-1 cursor-pointer"
        style={{ accentColor: accent === 'cyan' ? '#5ee0ff' : '#f9cf00' }}
      />
      <div className="flex-0 basis-20 flex items-center gap-0.5">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setEditing(true);
            setInputValue(e.target.value);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="w-full px-1.5 py-0.5 rounded bg-white/5 border border-gray-200 dark:border-border text-xs text-foreground/90 text-right outline-none focus:border-[#f9cf00] transition-colors"
        />
        {suffix && <span className="text-[10px] text-foreground/50">{suffix}</span>}
      </div>
    </div>
  );
}