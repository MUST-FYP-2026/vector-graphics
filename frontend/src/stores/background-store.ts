import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface BackgroundParams {
  enabled: boolean;
  systemKey: string;
  particleCount: number;
  dotSize: number;
  divergeAmt: number;
  speedMul: number;
  trailLength: number;
  trailOpacity: number;
  reverseRatio: number;
  bgBrightness: number;
  trailBrightness: number;
  followMode: boolean;
  followIdx: number;

  /**
   * 相机距离倍率：1.0 = 该系统内置默认距离。
   * 值域 0.3 - 3.0：<1 更近，>1 更远。
   */
  camDist: number;

  /** 目标帧率：60 / 30 / 0（0 = 关闭动画） */
  targetFps: number;
  /** 抗锯齿（需重建引擎生效） */
  antialias: boolean;
  /** 像素比（需重建引擎生效） */
  pixelRatio: number;
  /** 暂停吸引子轨迹：保留相机旋转/星星/极光，粒子不再推进 */
  paused: boolean;
}

export const DEFAULT_BACKGROUND_PARAMS: BackgroundParams = {
  enabled: true,
  systemKey: 'Chen-Lee',
  // 【用户默认 2026-10-13】截图那套参数 + 60fps + 最佳画质
  particleCount: 30,
  dotSize: 0.15,
  divergeAmt: 0.08,
  speedMul: 0.0002,
  trailLength: 2500,
  trailOpacity: 0.35,
  reverseRatio: 0.5,
  bgBrightness: 0.45,
  trailBrightness: 0.45,
  followMode: false,
  followIdx: 0,
  camDist: 0.3,
  targetFps: 60,
  antialias: true,
  pixelRatio: 2.0,
  paused: false,
};

export const SYSTEM_DEFAULT_OVERRIDES: Record<string, Partial<BackgroundParams>> = {
  'Chen-Lee':          { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.08, dotSize: 0.5 },
  'Lorenz':            { particleCount: 5, speedMul: 0.04, trailLength: 3500, divergeAmt: 0.05, dotSize: 0.6 },
  'Rikitake':          { particleCount: 5, speedMul: 0.03, trailLength: 3000, divergeAmt: 0.06 },
  'Thomas':            { particleCount: 6, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.10 },
  'Halvorsen':         { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.05 },
  'Dadras':            { particleCount: 5, speedMul: 0.03, trailLength: 3000, divergeAmt: 0.06 },
  'Wang':              { particleCount: 5, speedMul: 0.02, trailLength: 3000, divergeAmt: 0.06 },
  'Rössler':           { particleCount: 5, speedMul: 0.04, trailLength: 3000, divergeAmt: 0.06 },
  'Three-Scroll':      { particleCount: 5, speedMul: 0.03, trailLength: 3000, divergeAmt: 0.06 },
  'TSUCS2':            { particleCount: 5, speedMul: 0.02, trailLength: 2500, divergeAmt: 0.08 },
  'Burke-Shaw':        { particleCount: 4, speedMul: 0.02, trailLength: 2500, divergeAmt: 0.05 },
  'Chua':              { particleCount: 4, speedMul: 0.03, trailLength: 3000, divergeAmt: 0.06 },
  'Sakarya':           { particleCount: 5, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.06 },
  'Tigan':             { particleCount: 5, speedMul: 0.03, trailLength: 3000, divergeAmt: 0.06 },
  'Bouali':            { particleCount: 5, speedMul: 0.03, trailLength: 3000, divergeAmt: 0.06 },
  'Qi-FourWing':       { particleCount: 4, speedMul: 0.02, trailLength: 2500, divergeAmt: 0.05 },
  'Moore-Spiegel':     { particleCount: 4, speedMul: 0.02, trailLength: 2500, divergeAmt: 0.05 },
  'Chua-DoubleScroll': { particleCount: 4, speedMul: 0.02, trailLength: 3000, divergeAmt: 0.06 },
  'Sprott-A':          { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.06 },
  'Sprott-C':          { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.06 },
  'Sprott-E':          { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.06 },
  'Sprott-F':          { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.06 },
  'Sprott-G':          { particleCount: 4, speedMul: 0.03, trailLength: 2500, divergeAmt: 0.06 },
};

interface BackgroundState {
  /** 主背景当前生效参数 */
  params: BackgroundParams;

  /** 每种系统的用户自定义默认 */
  perSystem: Record<string, Partial<BackgroundParams>>;

  /** 持久化草稿：用户点了"保存草稿"后写入 */
  storedDraft: BackgroundParams | null;

  /** 抽屉是否打开 */
  drawerOpen: boolean;

  /** 编辑中的草稿（打开抽屉时初始化） */
  draft: BackgroundParams | null;

  /** 本次打开抽屉时是否从 storedDraft 恢复的 */
  loadedFromStoredDraft: boolean;

  hasUnsavedChanges: () => boolean;

  openDrawer: () => void;
  closeDrawer: () => void;
  setDraft: (patch: Partial<BackgroundParams>) => void;

  /** 应用 draft → params，清 storedDraft */
  applyDraft: () => void;

  /** 保存 draft → storedDraft，关抽屉，params 不动 */
  saveDraft: () => void;

  /** 放弃 draft，关抽屉，params 不动 */
  discardDraft: () => void;

  saveAsSystemDefault: () => void;
  applySystemDefault: () => void;
  reset: () => void;
}

export const useBackgroundStore = create<BackgroundState>()(
  persist(
    (set, get) => ({
      params: { ...DEFAULT_BACKGROUND_PARAMS },
      perSystem: {},
      storedDraft: null,
      drawerOpen: false,
      draft: null,
      loadedFromStoredDraft: false,

      hasUnsavedChanges: () => {
        const { draft, params } = get();
        if (!draft) return false;
        return JSON.stringify(draft) !== JSON.stringify(params);
      },

      openDrawer: () => {
        const { params, storedDraft } = get();
        if (storedDraft) {
          set({
            drawerOpen: true,
            draft: { ...storedDraft },
            loadedFromStoredDraft: true,
          });
        } else {
          set({
            drawerOpen: true,
            draft: { ...params },
            loadedFromStoredDraft: false,
          });
        }
      },

      closeDrawer: () => set({
        drawerOpen: false,
        draft: null,
        loadedFromStoredDraft: false,
      }),

      setDraft: (patch) =>
        set((s) => ({
          draft: s.draft ? { ...s.draft, ...patch } : null,
        })),

      applyDraft: () => {
        const { draft } = get();
        if (!draft) return;
        set({
          params: { ...draft },
          storedDraft: null,
          drawerOpen: false,
          draft: null,
          loadedFromStoredDraft: false,
        });
      },

      saveDraft: () => {
        const { draft } = get();
        if (!draft) return;
        set({
          storedDraft: { ...draft },
          drawerOpen: false,
          draft: null,
          loadedFromStoredDraft: false,
        });
      },

      discardDraft: () => set({
        drawerOpen: false,
        draft: null,
        loadedFromStoredDraft: false,
      }),

      saveAsSystemDefault: () => {
        const { draft, perSystem } = get();
        if (!draft) return;
        set({
          perSystem: { ...perSystem, [draft.systemKey]: { ...draft } },
        });
      },

      applySystemDefault: () => {
        const { draft, perSystem } = get();
        if (!draft) return;
        const key = draft.systemKey;
        const override = perSystem[key] ?? SYSTEM_DEFAULT_OVERRIDES[key] ?? {};
        set({
          draft: {
            ...DEFAULT_BACKGROUND_PARAMS,
            ...override,
            systemKey: key,
            enabled: draft.enabled,
            camDist: 1.0,
          },
        });
      },

      reset: () =>
        set({
          params: { ...DEFAULT_BACKGROUND_PARAMS },
          perSystem: {},
          storedDraft: null,
          draft: null,
          loadedFromStoredDraft: false,
        }),
    }),
    {
      name: 'attractor_background_v5',
      partialize: (s) => ({
        params: s.params,
        perSystem: s.perSystem,
        storedDraft: s.storedDraft,
      }),
      /**
       * 从 localStorage 恢复时，用默认值补齐缺失字段。
       * 场景：新版本加了字段（如 targetFps），但用户 localStorage 里的旧配置没有，
       * 如果不补齐，新字段会是 undefined，导致逻辑走兜底值或按钮不高亮。
       */
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<BackgroundState>;
        const pParams = (p.params ?? {}) as Partial<BackgroundParams>;
        const pDraft = (p.storedDraft ?? null) as Partial<BackgroundParams> | null;
        return {
          ...current,
          ...p,
          params: { ...DEFAULT_BACKGROUND_PARAMS, ...pParams },
          perSystem: p.perSystem ?? {},
          storedDraft: pDraft
            ? { ...DEFAULT_BACKGROUND_PARAMS, ...pDraft }
            : null,
        };
      },
    }
  )
);