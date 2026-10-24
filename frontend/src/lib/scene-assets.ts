/**
 * 2D 场景合成工作台 — 矢量素材库、背景预设与文本场景生成引擎。
 * 对应课程 Deliverable d)：二维场景合成（视觉场景合成 + 文本场景合成 + 场景元素布局）。
 */

export interface SceneAssetTemplate {
  key: string;
  name: string;
  category: 'nature' | 'building' | 'character' | 'decor';
  defaultWidth: number;
  defaultHeight: number;
  viewBox: string;
  /** 内部 SVG 元素字符串（不含外层 <svg>） */
  svgInner: string;
}

export interface SceneBackgroundPreset {
  key: string;
  name: string;
  type: 'gradient' | 'solid' | 'none';
  topColor: string;
  bottomColor: string;
  accentColor?: string;
}

export interface SceneCanvasPreset {
  key: string;
  name: string;
  desc: string;
  width: number;
  height: number;
}

export interface SceneActor {
  id: string;
  name: string;
  assetKey: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  viewBox: string;
  svgInner: string;
  /** 可选：自定义文本（针对文字标牌类演员） */
  customText?: string;
  /** 可选：自定义主色调覆盖 */
  tintColor?: string;
}

export const SCENE_CANVAS_PRESETS: SceneCanvasPreset[] = [
  { key: 'landscape', name: '标准横版', desc: '1200 × 800 (3:2)', width: 1200, height: 800 },
  { key: 'widescreen', name: '宽屏海报', desc: '1600 × 900 (16:9)', width: 1600, height: 900 },
  { key: 'square', name: '方形插画', desc: '1000 × 1000 (1:1)', width: 1000, height: 1000 },
  { key: 'portrait', name: '竖版海报', desc: '800 × 1200 (2:3)', width: 800, height: 1200 },
];

export const SCENE_BG_PRESETS: SceneBackgroundPreset[] = [
  {
    key: 'sunset',
    name: '落日熔金',
    type: 'gradient',
    topColor: '#2b1055',
    bottomColor: '#ff7e5f',
    accentColor: '#feb47b',
  },
  {
    key: 'daylight',
    name: '晴空万里',
    type: 'gradient',
    topColor: '#1e88e5',
    bottomColor: '#bbdefb',
    accentColor: '#e3f2fd',
  },
  {
    key: 'starry',
    name: '静谧星夜',
    type: 'gradient',
    topColor: '#090d16',
    bottomColor: '#1b2735',
    accentColor: '#2c3e50',
  },
  {
    key: 'aurora',
    name: '极光幻境',
    type: 'gradient',
    topColor: '#051937',
    bottomColor: '#00bf72',
    accentColor: '#a8eb12',
  },
  {
    key: 'spring',
    name: '春日暖阳',
    type: 'gradient',
    topColor: '#6dd5ed',
    bottomColor: '#fffbd5',
    accentColor: '#fef9d7',
  },
  {
    key: 'cyber',
    name: '赛博霓虹',
    type: 'gradient',
    topColor: '#0f0c29',
    bottomColor: '#302b63',
    accentColor: '#ff007f',
  },
  {
    key: 'paper',
    name: '暖白画纸',
    type: 'solid',
    topColor: '#f8f5f0',
    bottomColor: '#f8f5f0',
  },
  {
    key: 'transparent',
    name: '透明背景',
    type: 'none',
    topColor: '#000000',
    bottomColor: '#000000',
  },
];

export const ASSET_CATEGORIES: { key: SceneAssetTemplate['category']; label: string }[] = [
  { key: 'nature', label: '自然环境' },
  { key: 'building', label: '建筑城市' },
  { key: 'character', label: '灵动元素' },
  { key: 'decor', label: '装饰与文字' },
];

export const SCENE_ASSETS: SceneAssetTemplate[] = [
  // ==================== 自然环境 ====================
  {
    key: 'sun-glow',
    name: '烈日金阳',
    category: 'nature',
    defaultWidth: 220,
    defaultHeight: 220,
    viewBox: '0 0 200 200',
    svgInner: `
      <circle cx="100" cy="100" r="88" fill="#ff9e00" fill-opacity="0.18"/>
      <circle cx="100" cy="100" r="68" fill="#ffb703" fill-opacity="0.35"/>
      <circle cx="100" cy="100" r="50" fill="#ffd166"/>
    `,
  },
  {
    key: 'crescent-moon',
    name: '弯月星辉',
    category: 'nature',
    defaultWidth: 160,
    defaultHeight: 160,
    viewBox: '0 0 200 200',
    svgInner: `
      <circle cx="100" cy="100" r="78" fill="#fef08a" fill-opacity="0.12"/>
      <path d="M125 38 A62 62 0 1 0 162 135 A48 48 0 1 1 125 38 Z" fill="#fde047"/>
      <circle cx="65" cy="55" r="3" fill="#ffffff" fill-opacity="0.9"/>
      <circle cx="155" cy="70" r="2.5" fill="#fef08a"/>
    `,
  },
  {
    key: 'star-cluster',
    name: '璀璨星群',
    category: 'nature',
    defaultWidth: 480,
    defaultHeight: 220,
    viewBox: '0 0 480 220',
    svgInner: `
      <circle cx="40" cy="50" r="2.5" fill="#ffffff" fill-opacity="0.9"/>
      <circle cx="110" cy="30" r="1.8" fill="#ffffff" fill-opacity="0.7"/>
      <circle cx="185" cy="75" r="3" fill="#fde047" fill-opacity="0.95"/>
      <circle cx="260" cy="25" r="2.2" fill="#ffffff" fill-opacity="0.8"/>
      <circle cx="330" cy="60" r="1.6" fill="#ffffff" fill-opacity="0.6"/>
      <circle cx="410" cy="40" r="2.8" fill="#fef08a" fill-opacity="0.9"/>
      <circle cx="450" cy="95" r="2" fill="#ffffff" fill-opacity="0.75"/>
      <circle cx="80" cy="135" r="2" fill="#ffffff" fill-opacity="0.65"/>
      <circle cx="295" cy="120" r="2.5" fill="#ffffff" fill-opacity="0.85"/>
      <path d="M185 63 L187 73 L197 75 L187 77 L185 87 L183 77 L173 75 L183 73 Z" fill="#fef08a"/>
      <path d="M410 28 L412 38 L422 40 L412 42 L410 52 L408 42 L398 40 L408 38 Z" fill="#ffffff"/>
    `,
  },
  {
    key: 'cloud-soft',
    name: '流云朵朵',
    category: 'nature',
    defaultWidth: 260,
    defaultHeight: 110,
    viewBox: '0 0 260 110',
    svgInner: `
      <path d="M45 90 H215 A28 28 0 0 0 215 36 A36 36 0 0 0 150 20 A44 44 0 0 0 68 32 A30 30 0 0 0 45 90 Z" fill="#ffffff" fill-opacity="0.88"/>
      <path d="M75 90 H205 A20 20 0 0 0 205 52 A28 28 0 0 0 155 40 A32 32 0 0 0 95 48 A22 22 0 0 0 75 90 Z" fill="#f1f5f9" fill-opacity="0.6"/>
    `,
  },
  {
    key: 'mountain-range',
    name: '远黛山峦',
    category: 'nature',
    defaultWidth: 800,
    defaultHeight: 360,
    viewBox: '0 0 800 360',
    svgInner: `
      <polygon points="0,360 160,110 340,360" fill="#334155"/>
      <polygon points="160,110 215,195 185,195 160,165 135,195 105,195" fill="#e2e8f0" fill-opacity="0.85"/>
      <polygon points="210,360 430,50 660,360" fill="#1e293b"/>
      <polygon points="430,50 500,150 460,150 430,115 400,150 360,150" fill="#f8fafc" fill-opacity="0.9"/>
      <polygon points="480,360 650,130 800,360" fill="#475569"/>
    `,
  },
  {
    key: 'rolling-hills',
    name: '翠绿丘陵草坡',
    category: 'nature',
    defaultWidth: 1200,
    defaultHeight: 260,
    viewBox: '0 0 1200 260',
    svgInner: `
      <path d="M0 140 Q320 40 680 130 T1200 100 L1200 260 L0 260 Z" fill="#15803d"/>
      <path d="M0 170 Q420 240 820 140 T1200 170 L1200 260 L0 260 Z" fill="#16a34a"/>
      <path d="M0 215 Q300 170 650 210 T1200 195 L1200 260 L0 260 Z" fill="#22c55e"/>
    `,
  },
  {
    key: 'ocean-waves',
    name: '蔚蓝海浪层',
    category: 'nature',
    defaultWidth: 1200,
    defaultHeight: 240,
    viewBox: '0 0 1200 240',
    svgInner: `
      <path d="M0 70 Q150 30 300 70 T600 70 T900 70 T1200 70 L1200 240 L0 240 Z" fill="#0369a1"/>
      <path d="M0 115 Q150 155 300 115 T600 115 T900 115 T1200 115 L1200 240 L0 240 Z" fill="#0284c7"/>
      <path d="M0 165 Q150 135 300 165 T600 165 T900 165 T1200 165 L1200 240 L0 240 Z" fill="#0ea5e9"/>
    `,
  },
  {
    key: 'pine-tree',
    name: '苍翠松树',
    category: 'nature',
    defaultWidth: 140,
    defaultHeight: 220,
    viewBox: '0 0 140 220',
    svgInner: `
      <rect x="60" y="170" width="20" height="45" rx="3" fill="#78350f"/>
      <polygon points="70,15 20,95 120,95" fill="#15803d"/>
      <polygon points="70,55 14,140 126,140" fill="#166534"/>
      <polygon points="70,95 8,180 132,180" fill="#14532d"/>
    `,
  },
  {
    key: 'round-tree',
    name: '繁茂阔叶树',
    category: 'nature',
    defaultWidth: 160,
    defaultHeight: 210,
    viewBox: '0 0 160 210',
    svgInner: `
      <rect x="70" y="135" width="20" height="70" rx="4" fill="#7c2d12"/>
      <path d="M80 155 L55 125 M80 145 L105 120" stroke="#7c2d12" stroke-width="6" stroke-linecap="round"/>
      <circle cx="52" cy="95" r="38" fill="#16a34a"/>
      <circle cx="108" cy="95" r="36" fill="#15803d"/>
      <circle cx="80" cy="65" r="46" fill="#22c55e"/>
    `,
  },

  // ==================== 建筑城市 ====================
  {
    key: 'cottage-house',
    name: '温馨田园小屋',
    category: 'building',
    defaultWidth: 220,
    defaultHeight: 200,
    viewBox: '0 0 220 200',
    svgInner: `
      <rect x="145" y="30" width="24" height="55" fill="#b91c1c"/>
      <rect x="35" y="85" width="150" height="105" rx="4" fill="#fef3c7"/>
      <polygon points="18,90 110,20 202,90" fill="#dc2626"/>
      <rect x="92" y="125" width="36" height="65" rx="4" fill="#92400e"/>
      <circle cx="120" cy="158" r="3" fill="#fbbf24"/>
      <rect x="52" y="110" width="28" height="28" rx="3" fill="#38bdf8" stroke="#78350f" stroke-width="3"/>
      <rect x="140" y="110" width="28" height="28" rx="3" fill="#38bdf8" stroke="#78350f" stroke-width="3"/>
    `,
  },
  {
    key: 'windmill',
    name: '荷兰风车',
    category: 'building',
    defaultWidth: 220,
    defaultHeight: 260,
    viewBox: '0 0 220 260',
    svgInner: `
      <polygon points="75,250 92,105 128,105 145,250" fill="#b45309"/>
      <path d="M88 105 A22 22 0 0 1 132 105 Z" fill="#78350f"/>
      <rect x="101" y="205" width="18" height="45" rx="3" fill="#451a03"/>
      <g stroke="#f8fafc" stroke-width="5" stroke-linecap="round">
        <line x1="110" y1="105" x2="35" y2="30"/>
        <line x1="110" y1="105" x2="185" y2="180"/>
        <line x1="110" y1="105" x2="185" y2="30"/>
        <line x1="110" y1="105" x2="35" y2="180"/>
      </g>
      <polygon points="110,105 42,23 30,35 98,105" fill="#fde68a" fill-opacity="0.75"/>
      <polygon points="110,105 178,187 190,175 122,105" fill="#fde68a" fill-opacity="0.75"/>
      <polygon points="110,105 187,42 175,30 110,93" fill="#fde68a" fill-opacity="0.75"/>
      <polygon points="110,105 33,168 45,180 110,117" fill="#fde68a" fill-opacity="0.75"/>
      <circle cx="110" cy="105" r="9" fill="#f59e0b"/>
    `,
  },
  {
    key: 'lighthouse',
    name: '海岸灯塔',
    category: 'building',
    defaultWidth: 180,
    defaultHeight: 280,
    viewBox: '0 0 180 280',
    svgInner: `
      <polygon points="90,52 180,10 180,94" fill="#fef08a" fill-opacity="0.38"/>
      <polygon points="90,52 0,10 0,94" fill="#fef08a" fill-opacity="0.38"/>
      <polygon points="62,265 74,75 106,75 118,265" fill="#f8fafc"/>
      <polygon points="66,205 70,155 110,155 114,205" fill="#ef4444"/>
      <polygon points="72,125 74,90 106,90 108,125" fill="#ef4444"/>
      <rect x="68" y="68" width="44" height="10" rx="2" fill="#1e293b"/>
      <rect x="75" y="42" width="30" height="26" fill="#fef08a"/>
      <polygon points="70,42 90,18 110,42" fill="#dc2626"/>
      <ellipse cx="90" cy="268" rx="48" ry="10" fill="#334155"/>
    `,
  },
  {
    key: 'city-skyline',
    name: '现代城市天际线',
    category: 'building',
    defaultWidth: 900,
    defaultHeight: 320,
    viewBox: '0 0 900 320',
    svgInner: `
      <rect x="40" y="120" width="90" height="200" fill="#1e1b4b"/>
      <rect x="145" y="60" width="110" height="260" fill="#312e81"/>
      <polygon points="145,60 200,15 255,60" fill="#312e81"/>
      <rect x="270" y="140" width="85" height="180" fill="#1e293b"/>
      <rect x="370" y="45" width="125" height="275" fill="#0f172a"/>
      <rect x="428" y="5" width="8" height="40" fill="#38bdf8"/>
      <rect x="510" y="95" width="105" height="225" fill="#1e1b4b"/>
      <rect x="630" y="70" width="115" height="250" fill="#312e81"/>
      <rect x="760" y="130" width="95" height="190" fill="#0f172a"/>
      <g fill="#fde047" fill-opacity="0.8">
        <rect x="165" y="85" width="14" height="18"/><rect x="195" y="85" width="14" height="18"/><rect x="225" y="85" width="14" height="18"/>
        <rect x="165" y="120" width="14" height="18"/><rect x="225" y="120" width="14" height="18"/>
        <rect x="395" y="75" width="16" height="20"/><rect x="425" y="75" width="16" height="20"/><rect x="455" y="75" width="16" height="20"/>
        <rect x="395" y="115" width="16" height="20"/><rect x="425" y="115" width="16" height="20"/>
        <rect x="655" y="100" width="16" height="18"/><rect x="690" y="100" width="16" height="18"/>
        <rect x="655" y="140" width="16" height="18"/><rect x="690" y="140" width="16" height="18"/>
      </g>
    `,
  },

  // ==================== 灵动元素 ====================
  {
    key: 'hot-air-balloon',
    name: '彩色热气球',
    category: 'character',
    defaultWidth: 160,
    defaultHeight: 220,
    viewBox: '0 0 160 220',
    svgInner: `
      <line x1="65" y1="155" x2="68" y2="182" stroke="#94a3b8" stroke-width="2.5"/>
      <line x1="95" y1="155" x2="92" y2="182" stroke="#94a3b8" stroke-width="2.5"/>
      <rect x="62" y="180" width="36" height="26" rx="5" fill="#b45309"/>
      <path d="M80 12 C32 12 18 68 48 125 L62 155 H98 L112 125 C142 68 128 12 80 12 Z" fill="#ef4444"/>
      <path d="M80 12 C56 12 46 68 65 125 L71 155 H89 L95 125 C114 68 104 12 80 12 Z" fill="#facc15"/>
      <path d="M80 12 C70 12 66 68 74 125 L77 155 H83 L86 125 C94 68 90 12 80 12 Z" fill="#3b82f6"/>
    `,
  },
  {
    key: 'sailboat',
    name: '乘风帆船',
    category: 'character',
    defaultWidth: 190,
    defaultHeight: 210,
    viewBox: '0 0 190 210',
    svgInner: `
      <rect x="92" y="25" width="5" height="135" fill="#78350f"/>
      <polygon points="92,30 25,145 92,145" fill="#f8fafc"/>
      <polygon points="99,45 165,145 99,145" fill="#f97316"/>
      <polygon points="92,18 125,26 92,34" fill="#ef4444"/>
      <path d="M20 155 H170 L145 190 H45 Z" fill="#92400e"/>
      <path d="M32 170 H158" stroke="#fbbf24" stroke-width="4"/>
    `,
  },
  {
    key: 'bird-flock',
    name: '飞鸟群',
    category: 'character',
    defaultWidth: 200,
    defaultHeight: 110,
    viewBox: '0 0 200 110',
    svgInner: `
      <path d="M20 65 Q38 42 52 60 Q66 42 84 65" fill="none" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>
      <path d="M88 38 Q102 20 114 34 Q126 20 140 38" fill="none" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M135 72 Q147 56 158 68 Q169 56 181 72" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
    `,
  },
  {
    key: 'space-rocket',
    name: '星际火箭',
    category: 'character',
    defaultWidth: 150,
    defaultHeight: 240,
    viewBox: '0 0 150 240',
    svgInner: `
      <path d="M75 185 Q55 215 75 235 Q95 215 75 185 Z" fill="#f97316"/>
      <path d="M75 185 Q64 205 75 220 Q86 205 75 185 Z" fill="#facc15"/>
      <path d="M45 135 L18 175 L48 168 Z" fill="#dc2626"/>
      <path d="M105 135 L132 175 L102 168 Z" fill="#dc2626"/>
      <path d="M75 15 C42 55 42 125 48 175 H102 C108 125 108 55 75 15 Z" fill="#f1f5f9"/>
      <path d="M75 15 C60 35 54 55 52 70 H98 C96 55 90 35 75 15 Z" fill="#ef4444"/>
      <circle cx="75" cy="105" r="18" fill="#38bdf8" stroke="#475569" stroke-width="5"/>
    `,
  },
  {
    key: 'ring-planet',
    name: '环状行星',
    category: 'character',
    defaultWidth: 240,
    defaultHeight: 160,
    viewBox: '0 0 240 160',
    svgInner: `
      <circle cx="120" cy="80" r="48" fill="#8b5cf6"/>
      <path d="M80 55 Q120 70 162 52" fill="none" stroke="#a78bfa" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="120" cy="85" rx="98" ry="22" fill="none" stroke="#facc15" stroke-width="10" stroke-opacity="0.85" transform="rotate(-15 120 85)"/>
    `,
  },

  // ==================== 装饰与文字 ====================
  {
    key: 'banner-ribbon',
    name: '庆典横幅飘带',
    category: 'decor',
    defaultWidth: 360,
    defaultHeight: 90,
    viewBox: '0 0 360 90',
    svgInner: `
      <polygon points="15,28 55,28 45,50 55,72 15,72 28,50" fill="#d97706"/>
      <polygon points="345,28 305,28 315,50 305,72 345,72 332,50" fill="#d97706"/>
      <rect x="42" y="16" width="276" height="48" rx="8" fill="#f59e0b"/>
      <text x="180" y="47" text-anchor="middle" fill="#111827" font-size="22" font-weight="bold" font-family="sans-serif">{{TEXT}}</text>
    `,
  },
  {
    key: 'speech-bubble',
    name: '对话气泡标牌',
    category: 'decor',
    defaultWidth: 240,
    defaultHeight: 130,
    viewBox: '0 0 240 130',
    svgInner: `
      <path d="M24 16 H216 A14 14 0 0 1 230 30 V82 A14 14 0 0 1 216 96 H85 L52 122 L60 96 H24 A14 14 0 0 1 10 82 V30 A14 14 0 0 1 24 16 Z" fill="#ffffff"/>
      <text x="120" y="62" text-anchor="middle" fill="#0f172a" font-size="20" font-weight="bold" font-family="sans-serif">{{TEXT}}</text>
    `,
  },
  {
    key: 'scene-title',
    name: '艺术标题文字',
    category: 'decor',
    defaultWidth: 360,
    defaultHeight: 80,
    viewBox: '0 0 360 80',
    svgInner: `
      <text x="180" y="52" text-anchor="middle" fill="#ffffff" font-size="36" font-weight="bold" font-family="sans-serif" letter-spacing="2">{{TEXT}}</text>
    `,
  },
];

/**
 * 预设完整 2D 场景模板（支持一键应用或由文本提示词匹配驱动）。
 */
export interface ScenePresetTemplate {
  key: string;
  name: string;
  prompt: string;
  bgKey: string;
  actors: Omit<SceneActor, 'id'>[];
}

function makeActorFromAsset(
  assetKey: string,
  overrides: Partial<Omit<SceneActor, 'id'>>
): Omit<SceneActor, 'id'> {
  const asset = SCENE_ASSETS.find((a) => a.key === assetKey) || SCENE_ASSETS[0];
  return {
    name: overrides.name || asset.name,
    assetKey: asset.key,
    x: overrides.x ?? 100,
    y: overrides.y ?? 100,
    width: overrides.width ?? asset.defaultWidth,
    height: overrides.height ?? asset.defaultHeight,
    rotation: overrides.rotation ?? 0,
    scaleX: overrides.scaleX ?? 1,
    scaleY: overrides.scaleY ?? 1,
    opacity: overrides.opacity ?? 1,
    visible: true,
    locked: false,
    viewBox: asset.viewBox,
    svgInner: asset.svgInner,
    customText: overrides.customText,
    tintColor: overrides.tintColor,
  };
}

export const SCENE_PRESET_TEMPLATES: ScenePresetTemplate[] = [
  {
    key: 'sunset-valley',
    name: '落日山谷与热气球',
    prompt: '夕阳落日下的连绵山峦、苍翠草坡、热气球与飞鸟群',
    bgKey: 'sunset',
    actors: [
      makeActorFromAsset('sun-glow', { name: '夕阳', x: 760, y: 80, width: 260, height: 260 }),
      makeActorFromAsset('cloud-soft', { name: '晚霞云朵 1', x: 140, y: 95, width: 250, height: 105, opacity: 0.75 }),
      makeActorFromAsset('cloud-soft', { name: '晚霞云朵 2', x: 860, y: 150, width: 210, height: 90, opacity: 0.65 }),
      makeActorFromAsset('mountain-range', { name: '远景山脉', x: 180, y: 260, width: 920, height: 400 }),
      makeActorFromAsset('rolling-hills', { name: '前景草坡', x: 0, y: 540, width: 1200, height: 260 }),
      makeActorFromAsset('pine-tree', { name: '左侧松树 1', x: 70, y: 470, width: 130, height: 210 }),
      makeActorFromAsset('pine-tree', { name: '左侧松树 2', x: 165, y: 510, width: 105, height: 170 }),
      makeActorFromAsset('hot-air-balloon', { name: '主热气球', x: 340, y: 130, width: 160, height: 220 }),
      makeActorFromAsset('hot-air-balloon', { name: '远景热气球', x: 580, y: 210, width: 95, height: 130, opacity: 0.85 }),
      makeActorFromAsset('bird-flock', { name: '暮归飞鸟', x: 650, y: 120, width: 180, height: 100 }),
    ],
  },
  {
    key: 'starry-lighthouse',
    name: '星夜灯塔与远航帆船',
    prompt: '静谧星夜下的弯月、璀璨星群、蔚蓝海浪、海岸灯塔与帆船',
    bgKey: 'starry',
    actors: [
      makeActorFromAsset('star-cluster', { name: '漫天繁星 1', x: 60, y: 30, width: 520, height: 220 }),
      makeActorFromAsset('star-cluster', { name: '漫天繁星 2', x: 620, y: 40, width: 500, height: 210 }),
      makeActorFromAsset('crescent-moon', { name: '夜空弯月', x: 880, y: 55, width: 170, height: 170 }),
      makeActorFromAsset('mountain-range', { name: '远岸群山', x: -60, y: 310, width: 780, height: 330, opacity: 0.65 }),
      makeActorFromAsset('lighthouse', { name: '海岸灯塔', x: 140, y: 330, width: 190, height: 300 }),
      makeActorFromAsset('sailboat', { name: '远航帆船', x: 680, y: 400, width: 190, height: 210 }),
      makeActorFromAsset('ocean-waves', { name: '夜海波涛', x: 0, y: 560, width: 1200, height: 240 }),
    ],
  },
  {
    key: 'spring-countryside',
    name: '春日田园风车小屋',
    prompt: '晴朗春日暖阳下的白云、翠绿丘陵、荷兰风车、温馨小屋与阔叶树',
    bgKey: 'spring',
    actors: [
      makeActorFromAsset('sun-glow', { name: '春日暖阳', x: 110, y: 60, width: 200, height: 200 }),
      makeActorFromAsset('cloud-soft', { name: '晴空云朵 1', x: 380, y: 75, width: 260, height: 110 }),
      makeActorFromAsset('cloud-soft', { name: '晴空云朵 2', x: 780, y: 105, width: 220, height: 95 }),
      makeActorFromAsset('bird-flock', { name: '飞鸟', x: 620, y: 150, width: 170, height: 95 }),
      makeActorFromAsset('rolling-hills', { name: '田园草坡', x: 0, y: 520, width: 1200, height: 280 }),
      makeActorFromAsset('windmill', { name: '荷兰风车', x: 760, y: 330, width: 230, height: 270 }),
      makeActorFromAsset('cottage-house', { name: '田园小屋', x: 240, y: 410, width: 220, height: 200 }),
      makeActorFromAsset('round-tree', { name: '阔叶树 1', x: 80, y: 410, width: 160, height: 210 }),
      makeActorFromAsset('round-tree', { name: '阔叶树 2', x: 480, y: 430, width: 140, height: 185 }),
    ],
  },
  {
    key: 'space-odyssey',
    name: '深空星际火箭探索',
    prompt: '赛博深空星云、璀璨繁星、环状行星与发射升空的星际火箭',
    bgKey: 'cyber',
    actors: [
      makeActorFromAsset('star-cluster', { name: '深空星群 1', x: 50, y: 40, width: 540, height: 240 }),
      makeActorFromAsset('star-cluster', { name: '深空星群 2', x: 600, y: 60, width: 540, height: 240 }),
      makeActorFromAsset('ring-planet', { name: '环状行星', x: 760, y: 120, width: 280, height: 190 }),
      makeActorFromAsset('crescent-moon', { name: '伴星弯月', x: 160, y: 110, width: 150, height: 150 }),
      makeActorFromAsset('space-rocket', { name: '探索号火箭', x: 490, y: 240, width: 180, height: 290, rotation: 15 }),
      makeActorFromAsset('mountain-range', { name: '外星山脉地表', x: 120, y: 480, width: 960, height: 340 }),
    ],
  },
];

/**
 * 文本描述生成 2D 场景（语义关键词解析与空间构图算法）。
 * 根据用户输入的自然语言描述，自动推断氛围背景并按远景→中景→前景层次排布矢量演员。
 */
export function generateSceneFromPrompt(
  prompt: string,
  canvasWidth: number = 1200,
  canvasHeight: number = 800
): { bgKey: string; actors: SceneActor[] } {
  const p = prompt.toLowerCase();

  // 1. 推断背景氛围
  let bgKey = 'daylight';
  if (p.includes('夕阳') || p.includes('落日') || p.includes('黄昏') || p.includes('晚霞') || p.includes('sunset')) {
    bgKey = 'sunset';
  } else if (p.includes('星') || p.includes('夜') || p.includes('月') || p.includes('night') || p.includes('star')) {
    bgKey = 'starry';
  } else if (p.includes('极光') || p.includes('aurora')) {
    bgKey = 'aurora';
  } else if (p.includes('太空') || p.includes('宇宙') || p.includes('赛博') || p.includes('火箭') || p.includes('space')) {
    bgKey = 'cyber';
  } else if (p.includes('春') || p.includes('田园') || p.includes('暖阳') || p.includes('spring')) {
    bgKey = 'spring';
  }

  const rawActors: Omit<SceneActor, 'id'>[] = [];

  // 2. 天空层（星星 / 太阳 / 月亮 / 云朵 / 行星）
  if (bgKey === 'starry' || bgKey === 'cyber' || bgKey === 'aurora' || p.includes('星')) {
    rawActors.push(makeActorFromAsset('star-cluster', { name: '星群左', x: 60, y: 30, width: 480, height: 210 }));
    rawActors.push(makeActorFromAsset('star-cluster', { name: '星群右', x: canvasWidth - 540, y: 45, width: 480, height: 210 }));
  }

  if (p.includes('月') || bgKey === 'starry') {
    rawActors.push(makeActorFromAsset('crescent-moon', { name: '弯月', x: canvasWidth * 0.72, y: 60, width: 165, height: 165 }));
  } else if (p.includes('太阳') || p.includes('日') || p.includes('阳') || bgKey === 'sunset' || bgKey === 'spring' || bgKey === 'daylight') {
    rawActors.push(makeActorFromAsset('sun-glow', { name: '太阳', x: canvasWidth * 0.68, y: 70, width: 230, height: 230 }));
  }

  if (p.includes('行星') || p.includes('星球') || p.includes('太空') || p.includes('宇宙')) {
    rawActors.push(makeActorFromAsset('ring-planet', { name: '环状行星', x: canvasWidth * 0.66, y: 110, width: 260, height: 175 }));
  }

  if (p.includes('云') || bgKey === 'daylight' || bgKey === 'spring' || bgKey === 'sunset') {
    rawActors.push(makeActorFromAsset('cloud-soft', { name: '流云 1', x: canvasWidth * 0.14, y: 90, width: 250, height: 105, opacity: 0.85 }));
    rawActors.push(makeActorFromAsset('cloud-soft', { name: '流云 2', x: canvasWidth * 0.52, y: 125, width: 210, height: 90, opacity: 0.75 }));
  }

  // 3. 远景层（山脉 / 城市天际线）
  if (p.includes('城') || p.includes('高楼') || p.includes('都市') || p.includes('city')) {
    rawActors.push(
      makeActorFromAsset('city-skyline', {
        name: '城市天际线',
        x: (canvasWidth - 960) / 2,
        y: canvasHeight - 360,
        width: 960,
        height: 340,
      })
    );
  } else if (p.includes('山') || p.includes('谷') || p.includes('雪山') || bgKey === 'sunset' || bgKey === 'aurora') {
    rawActors.push(
      makeActorFromAsset('mountain-range', {
        name: '远景群山',
        x: (canvasWidth - 880) / 2,
        y: canvasHeight - 520,
        width: 880,
        height: 380,
      })
    );
  }

  // 4. 中景建筑与主体层（灯塔 / 风车 / 小屋 / 树林 / 热气球 / 帆船 / 火箭 / 飞鸟）
  if (p.includes('灯塔')) {
    rawActors.push(makeActorFromAsset('lighthouse', { name: '海岸灯塔', x: canvasWidth * 0.14, y: canvasHeight - 470, width: 185, height: 290 }));
  }
  if (p.includes('风车')) {
    rawActors.push(makeActorFromAsset('windmill', { name: '荷兰风车', x: canvasWidth * 0.65, y: canvasHeight - 460, width: 220, height: 260 }));
  }
  if (p.includes('小屋') || p.includes('房') || p.includes('田园') || p.includes('村')) {
    rawActors.push(makeActorFromAsset('cottage-house', { name: '田园小屋', x: canvasWidth * 0.22, y: canvasHeight - 390, width: 220, height: 200 }));
  }
  if (p.includes('松') || p.includes('林')) {
    rawActors.push(makeActorFromAsset('pine-tree', { name: '苍翠松树 1', x: canvasWidth * 0.08, y: canvasHeight - 330, width: 130, height: 210 }));
    rawActors.push(makeActorFromAsset('pine-tree', { name: '苍翠松树 2', x: canvasWidth * 0.16, y: canvasHeight - 295, width: 105, height: 175 }));
  } else if (p.includes('树')) {
    rawActors.push(makeActorFromAsset('round-tree', { name: '繁茂大树', x: canvasWidth * 0.1, y: canvasHeight - 380, width: 160, height: 210 }));
  }
  if (p.includes('热气球')) {
    rawActors.push(makeActorFromAsset('hot-air-balloon', { name: '主热气球', x: canvasWidth * 0.3, y: 135, width: 160, height: 220 }));
    rawActors.push(makeActorFromAsset('hot-air-balloon', { name: '远景热气球', x: canvasWidth * 0.5, y: 215, width: 96, height: 135, opacity: 0.85 }));
  }
  if (p.includes('船') || p.includes('帆')) {
    rawActors.push(makeActorFromAsset('sailboat', { name: '远航帆船', x: canvasWidth * 0.58, y: canvasHeight - 395, width: 190, height: 210 }));
  }
  if (p.includes('火箭') || p.includes('飞船')) {
    rawActors.push(makeActorFromAsset('space-rocket', { name: '星际火箭', x: canvasWidth * 0.42, y: 220, width: 170, height: 270, rotation: 12 }));
  }
  if (p.includes('鸟') || p.includes('鸥') || p.includes('雁')) {
    rawActors.push(makeActorFromAsset('bird-flock', { name: '飞鸟群', x: canvasWidth * 0.54, y: 130, width: 185, height: 100 }));
  }

  // 5. 前景地形层（海浪 / 丘陵草坡）
  if (p.includes('海') || p.includes('浪') || p.includes('水') || p.includes('湖') || p.includes('船') || p.includes('灯塔')) {
    rawActors.push(
      makeActorFromAsset('ocean-waves', {
        name: '海浪前景',
        x: 0,
        y: canvasHeight - 240,
        width: canvasWidth,
        height: 240,
      })
    );
  } else if (!p.includes('太空') && !p.includes('宇宙')) {
    rawActors.push(
      makeActorFromAsset('rolling-hills', {
        name: '翠绿丘陵前景',
        x: 0,
        y: canvasHeight - 260,
        width: canvasWidth,
        height: 260,
      })
    );
  }

  // 若提示词太泛未命中特定主体，默认补充热气球与飞鸟让画面饱满
  if (rawActors.length <= 3) {
    rawActors.push(makeActorFromAsset('mountain-range', { name: '远山', x: 200, y: canvasHeight - 500, width: 800, height: 350 }));
    rawActors.push(makeActorFromAsset('hot-air-balloon', { name: '热气球', x: 360, y: 150, width: 160, height: 220 }));
    rawActors.push(makeActorFromAsset('bird-flock', { name: '飞鸟群', x: 640, y: 140, width: 180, height: 100 }));
  }

  const now = Date.now();
  const actors: SceneActor[] = rawActors.map((a, idx) => ({
    ...a,
    id: `actor-${now}-${idx}`,
  }));

  return { bgKey, actors };
}

/**
 * 将单个演员渲染为内部 SVG 片段（处理文字替换与色调覆盖）。
 */
export function renderActorSvgInner(actor: SceneActor): string {
  let content = actor.svgInner;
  if (content.includes('{{TEXT}}')) {
    const safeText = (actor.customText || actor.name || 'Vector Scene')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    content = content.replace(/\{\{TEXT\}\}/g, safeText);
  }
  return content;
}

/**
 * 将整个 2D 场景（背景 + 所有可见演员）合成为标准、独立的 SVG 字符串，
 * 可直接用于保存文件、下载或发布到社区。
 */
export function composeSceneToSvgString(params: {
  width: number;
  height: number;
  bg: SceneBackgroundPreset;
  actors: SceneActor[];
}): string {
  const { width, height, bg, actors } = params;
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
  );

  // 背景定义与矩形
  if (bg.type === 'gradient') {
    parts.push(`  <defs>`);
    parts.push(`    <linearGradient id="scene-bg-grad" x1="0%" y1="0%" x2="0%" y2="100%">`);
    parts.push(`      <stop offset="0%" stop-color="${bg.topColor}" />`);
    if (bg.accentColor) {
      parts.push(`      <stop offset="60%" stop-color="${bg.bottomColor}" />`);
      parts.push(`      <stop offset="100%" stop-color="${bg.accentColor}" />`);
    } else {
      parts.push(`      <stop offset="100%" stop-color="${bg.bottomColor}" />`);
    }
    parts.push(`    </linearGradient>`);
    parts.push(`  </defs>`);
    parts.push(`  <rect width="${width}" height="${height}" fill="url(#scene-bg-grad)" />`);
  } else if (bg.type === 'solid') {
    parts.push(`  <rect width="${width}" height="${height}" fill="${bg.topColor}" />`);
  }

  // 按顺序合成所有可见演员
  for (const actor of actors) {
    if (!actor.visible) continue;
    const cx = actor.x + actor.width / 2;
    const cy = actor.y + actor.height / 2;
    const transforms: string[] = [];
    if (actor.rotation !== 0) {
      transforms.push(`rotate(${actor.rotation} ${cx} ${cy})`);
    }
    if (actor.scaleX !== 1 || actor.scaleY !== 1) {
      transforms.push(`translate(${cx} ${cy}) scale(${actor.scaleX} ${actor.scaleY}) translate(${-cx} ${-cy})`);
    }
    const transformAttr = transforms.length > 0 ? ` transform="${transforms.join(' ')}"` : '';
    const opacityAttr = actor.opacity < 1 ? ` opacity="${actor.opacity}"` : '';
    const styleAttr = actor.tintColor ? ` style="color: ${actor.tintColor};"` : '';
    const inner = renderActorSvgInner(actor);

    parts.push(
      `  <g data-actor-id="${actor.id}" data-actor-name="${actor.name.replace(/"/g, '&quot;')}"${transformAttr}${opacityAttr}${styleAttr}>`
    );
    parts.push(
      `    <svg x="${Math.round(actor.x)}" y="${Math.round(actor.y)}" width="${Math.round(actor.width)}" height="${Math.round(actor.height)}" viewBox="${actor.viewBox}" preserveAspectRatio="none">`
    );
    parts.push(`      ${inner}`);
    parts.push(`    </svg>`);
    parts.push(`  </g>`);
  }

  parts.push(`</svg>`);
  return parts.join('\n');
}
