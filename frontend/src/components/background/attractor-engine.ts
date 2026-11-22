import * as THREE from 'three';
import type { BackgroundParams } from '@/stores/background-store';

/**
 * 20+ 种奇异吸引子系统定义。
 * 与原始 attractors-full.html 完全一致。
 */
interface AttractorSystem {
  dt: number;
  scale: number;
  camDist: number;
  hue: number;
  center?: [number, number, number];
  rotY?: number;
  label: string;
  init: () => [number, number, number];
  derivatives: (x: number, y: number, z: number) => [number, number, number];
  [key: string]: unknown;
}

const SYSTEMS: Record<string, AttractorSystem> = {
  'Chen-Lee': {
    alpha: 5, beta: -10, gamma: -0.38,
    dt: 0.0025, scale: 1.6, camDist: 55, hue: 45,
    init() { return [0.5, 0.5, 0.5]; },
    derivatives(x, y, z) {
      const a = (this as unknown as { alpha: number; beta: number; gamma: number });
      return [a.alpha * x - y * z, a.beta * y + x * z, a.gamma * z + (x * y) / 3];
    },
    label: 'α=5 β=-10 γ=-0.38',
  },
  Lorenz: {
    sigma: 10, rho: 28, beta: 8 / 3,
    dt: 0.005, scale: 1.0, camDist: 80, hue: 30, center: [0, 0, 25],
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { sigma: number; rho: number; beta: number });
      return [s.sigma * (y - x), x * (s.rho - z) - y, x * y - s.beta * z];
    },
    label: 'σ=10 ρ=28 β=8/3',
  },
  Rikitake: {
    mu: 2, a: 5,
    dt: 0.01, scale: 3.5, camDist: 70, hue: 40, center: [0, 0, 6],
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { mu: number; a: number });
      return [-s.mu * x + y * z, -s.mu * y + (z - s.a) * x, 1 - x * y];
    },
    label: 'μ=2 a=5',
  },
  Thomas: {
    b: 0.208186,
    dt: 0.005, scale: 1.8, camDist: 35, hue: 275,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { b: number });
      return [Math.sin(y) - s.b * x, Math.sin(z) - s.b * y, Math.sin(x) - s.b * z];
    },
    label: 'b = 0.208186',
  },
  Halvorsen: {
    a: 1.89,
    dt: 0.01, scale: 1.5, camDist: 60, hue: 20,
    init() { return [-1, -1, -1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number });
      return [
        -s.a * x - 4 * y - 4 * z - y * y,
        -s.a * y - 4 * z - 4 * x - z * z,
        -s.a * z - 4 * x - 4 * y - x * x,
      ];
    },
    label: 'a = 1.89',
  },
  Dadras: {
    a: 3, b: 2.7, c: 1.7, d: 2, e: 9,
    dt: 0.005, scale: 1.5, camDist: 80, hue: 90,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number; c: number; d: number; e: number });
      return [y - s.a * x + s.b * y * z, s.c * y - x * z + z, s.d * x * y - s.e * z];
    },
    label: 'a=3 b=2.7 c=1.7 d=2 e=9',
  },
  Wang: {
    a: 10, b: 40, c: -1, d: 1, e: 8 / 3,
    dt: 0.002, scale: 1.0, camDist: 60, hue: 0,
    init() { return [10, 10, 10]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number; c: number; d: number; e: number });
      return [s.a * (y - x), s.b * x + s.c * y - x * z, s.d * x * x - s.e * z];
    },
    label: 'Wang 吸引子',
  },
  'Rössler': {
    a: 0.2, b: 0.2, c: 5.7,
    dt: 0.02, scale: 1.5, camDist: 60, hue: 60,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number; c: number });
      return [-y - z, x + s.a * y, s.b + z * (x - s.c)];
    },
    label: 'a=0.2 b=0.2 c=5.7',
  },
  'Three-Scroll': {
    a: 2, b: 6.7,
    dt: 0.003, scale: 2.0, camDist: 80, hue: 165,
    init() { return [1, 0, -1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number });
      return [-s.a * x + s.b * y - y * z, x, -z + y * y];
    },
    label: 'Rucklidge a=2 b=6.7',
  },
  TSUCS2: {
    a: 40, b: 55, c: 1.833, d: 0.16, e: 0.65, f: 20,
    dt: 0.002, scale: 0.25, camDist: 60, hue: 195,
    init() { return [10, 10, 10]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number; c: number; d: number; e: number; f: number });
      return [
        s.a * (y - x) + s.d * x * z,
        s.b * x - x * z + s.f * y,
        -s.e * x * x + x * y + s.c * z,
      ];
    },
    label: 'TSUCS2 三卷轴',
  },
  'Burke-Shaw': {
    dt: 0.002, scale: 9, camDist: 55, hue: 110,
    init() { return [1, 0, 0]; },
    derivatives(x, y, z) {
      return [-10 * (x + y), -y - 10 * x * z, 10 * x * y + 4.272];
    },
    label: 'Burke-Shaw',
  },
  Chua: {
    alpha: 9, beta: 13.5,
    dt: 0.003, scale: 1.6, camDist: 55, rotY: 2.18, hue: 130,
    init() { return [0.7, 0, 0]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { alpha: number; beta: number });
      const h = (2 / 7) * x
        + 0.5 * ((-1 / 7) - (2 / 7)) * (Math.abs(x + 1) - Math.abs(x - 1))
        + 0.5 * ((2 / 7) - (-4 / 7)) * (Math.abs(x + 2.15) - Math.abs(x - 2.15))
        + 0.5 * ((-4 / 7) - (2 / 7)) * (Math.abs(x + 3.6) - Math.abs(x - 3.6));
      return [s.alpha * (y - h), x - y + z, -s.beta * y];
    },
    label: '四涡卷 Chua',
  },
  Sakarya: {
    a: 0.4, b: 0.3,
    dt: 0.005, scale: 1.2, camDist: 60, center: [0.5, 0, 2.8], hue: 190,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number });
      return [-x + y + y * z, -x - y + s.a * x * z, z - s.b * x * y];
    },
    label: 'Sakarya 蝴蝶之翼',
  },
  Tigan: {
    a: 2.1, b: 0.6, c: 30,
    dt: 0.005, scale: 2.2, camDist: 70, center: [0, 0, 12.5], hue: 265,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number; c: number });
      return [s.a * (y - x), (s.c - s.a) * x - s.a * x * z, x * y - s.b * z];
    },
    label: 'Tigan 巨型螺旋',
  },
  Bouali: {
    alpha: 0.3, s: 1.0,
    dt: 0.005, scale: 3.5, camDist: 60, center: [0, 3.9, 0], hue: 150,
    init() { return [1, 1, 0]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { alpha: number; s: number });
      return [
        x * (4 - y) + s.alpha * z,
        -y * (1 - x * x),
        -x * (1.5 - s.s * z) - 0.05 * z,
      ];
    },
    label: 'Bouali 三翼缎带',
  },
  'Qi-FourWing': {
    a: 14, b: 43, c: -1, d: 16, e: 4,
    dt: 0.002, scale: 0.12, camDist: 85, center: [0, 0, 0], hue: 310,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { a: number; b: number; c: number; d: number; e: number });
      return [
        s.a * (y - x) + s.e * y * z,
        s.c * x + s.d * y - x * z,
        -s.b * z + x * y,
      ];
    },
    label: 'Qi 四翼',
  },
  'Moore-Spiegel': {
    dt: 0.002, scale: 0.18, camDist: 80, hue: 210,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) {
      return [y, z, -z + 9 * y - x * x * y - 5 * x];
    },
    label: 'Moore-Spiegel',
  },
  'Chua-DoubleScroll': {
    alpha: 15.6, beta: 28, m0: -1.143, m1: -0.714,
    dt: 0.002, scale: 7.5, camDist: 65, hue: 30,
    init() { return [0.7, 0, 0]; },
    derivatives(x, y, z) {
      const s = (this as unknown as { alpha: number; beta: number; m0: number; m1: number });
      const f = s.m1 * x + 0.5 * (s.m0 - s.m1) * (Math.abs(x + 1) - Math.abs(x - 1));
      return [s.alpha * (y - x - f), x - y + z, -s.beta * y];
    },
    label: '双涡卷 Chua',
  },
  'Sprott-A': {
    dt: 0.005, scale: 6, camDist: 60, hue: 275,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) { return [y, -x + y * z, 1 - y * y]; },
    label: 'Sprott A',
  },
  'Sprott-C': {
    dt: 0.005, scale: 4.7, camDist: 65, hue: 160,
    init() { return [1, 1, 1]; },
    derivatives(x, y, z) { return [y * z, x - y, 1 - x * x]; },
    label: 'Sprott C',
  },
  'Sprott-E': {
    dt: 0.005, scale: 6.5, camDist: 72, center: [0.25, 0.38, 1.64], hue: 48,
    init() { return [0.25, 0.38, 1.64]; },
    derivatives(x, y, z) { return [y * z, x * x - y, 1 - 4 * x]; },
    label: 'Sprott E',
  },
  'Sprott-F': {
    dt: 0.005, scale: 10.8, camDist: 72, center: [-0.45, -0.9, 0.9], hue: 120,
    init() { return [-0.45, -0.9, 0.9]; },
    derivatives(x, y, z) { return [y + z, -x + 0.5 * y, x * x - z]; },
    label: 'Sprott F',
  },
  'Sprott-G': {
    dt: 0.005, scale: 13, camDist: 70, center: [-0.39, -0.39, 0.16], hue: 20,
    init() { return [-0.39, -0.39, 0.16]; },
    derivatives(x, y, z) { return [0.4 * x + z, x * z - y, -x + y]; },
    label: 'Sprott G',
  },
};

export const SYSTEM_KEYS = Object.keys(SYSTEMS);

/** RK4 积分 */
function rk4(
  sys: AttractorSystem,
  x: number, y: number, z: number, dt: number
): [number, number, number] {
  const d = sys.derivatives.bind(sys);
  const k1 = d(x, y, z);
  const k2 = d(x + k1[0] * dt / 2, y + k1[1] * dt / 2, z + k1[2] * dt / 2);
  const k3 = d(x + k2[0] * dt / 2, y + k2[1] * dt / 2, z + k2[2] * dt / 2);
  const k4 = d(x + k3[0] * dt, y + k3[1] * dt, z + k3[2] * dt);
  return [
    x + (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * dt / 6,
    y + (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * dt / 6,
    z + (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) * dt / 6,
  ];
}

function randn(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const BASE_STEPS = 320;
const RELEASE_INTERVAL = 3;
const ESCAPE_THRESHOLD = 1e5;
const NO_PERTURB = ['Sprott-A', 'Sprott-C', 'Sprott-E', 'Sprott-F', 'Sprott-G'];

/** 单个粒子 */
class Particle {
  x: number; y: number; z: number;
  hue: number;
  system: AttractorSystem;
  positions: Float32Array;
  count = 0;
  perturbPhase: number;
  direction: 1 | -1;

  constructor(
    sys: AttractorSystem,
    sysKey: string,
    hue: number,
    index: number,
    total: number,
    divergeAmt: number,
    reverseRatio: number,
    trailLength: number
  ) {
    const init = sys.init();
    const s = 0.6 / Math.max(1e-9, sys.scale);
    const a = (index / Math.max(1, total)) * Math.PI * 2;
    const b = (index / Math.max(1, total)) * Math.PI;
    const cb = Math.cos(b);
    const offX = Math.cos(a) * cb;
    const offY = Math.sin(b);
    const offZ = Math.sin(a) * cb;

    this.direction = index < Math.round(total * reverseRatio) ? -1 : 1;
    const sx = this.direction === -1 ? -1 : 1;
    const sy = this.direction === -1 ? -1 : 1;

    this.x = sx * init[0] + offX * s + randn() * s * 0.1;
    this.y = sy * init[1] + offY * s + randn() * s * 0.1;
    this.z = init[2] + offZ * s + randn() * s * 0.1;
    this.hue = hue;
    this.perturbPhase = index * 2.39996323;
    this.positions = new Float32Array(trailLength * 3);

    // 扰动系统参数
    const result: AttractorSystem = { ...sys };
    if (NO_PERTURB.indexOf(sysKey) === -1) {
      const denom = Math.max(1, total - 1);
      const t = (index / denom) - 0.5;
      if (sysKey === 'Halvorsen') {
        result.a = 1.5 + (index / denom) * 0.7;
      } else {
        const keys = ['a', 'b', 'c', 'd', 'alpha', 'mu', 'gamma', 'sigma', 'rho', 'beta'];
        for (const k of keys) {
          const v = sys[k];
          if (typeof v === 'number') {
            result[k] = v + t * Math.abs(v) * divergeAmt;
          }
        }
      }
    }
    // 保留原类型原型（derivatives/init 是方法）
    result.derivatives = sys.derivatives;
    result.init = sys.init;
    this.system = result;
  }
}

/**
 * 全屏背景吸引子引擎。
 * <p>
 * 只暴露 updateParams / dispose，内部管理所有 Three.js 对象。
 */
export class AttractorEngine {
  public isLightMode = false;
  private container: HTMLElement;
  private params: BackgroundParams;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;

  private bgBrightness: number;
  private trailBrightness: number;

  private skyMaterial: THREE.MeshBasicMaterial | null = null;
  private starsMaterial: THREE.PointsMaterial | null = null;
  private stars: THREE.Points | null = null;
  private auroras: THREE.Mesh[] = [];
  private auroraTime = 0;

  private particles: Particle[] = [];
  private lineMeshes: THREE.Line[] = [];
  private dotGeo: THREE.BufferGeometry | null = null;
  private dots: THREE.Points | null = null;
  private dotTex: THREE.Texture | null = null;

  private activeCount = 0;
  private releaseCounter = 0;
  private totalSteps = 0;
  private frameCount = 0;
  private colorShift = 0;

  // 相机自动缓慢旋转（无用户交互）
  private yaw = 0.6;
  private pitch = 0.5;
  private camDist = 55;
  private targetYaw = 0.6;
  private targetPitch = 0.5;
  private targetDist = 55;

  private followPos = new THREE.Vector3();
  private rafId = 0;
  private disposed = false;
  /** 上一帧时间戳，用于帧率限制 */
  private lastFrameTime = 0;
  private resizeHandler: () => void;

  constructor(container: HTMLElement, params: BackgroundParams, isLightMode = false) {
    this.isLightMode = isLightMode;
    this.container = container;
    this.params = { ...params };
    this.bgBrightness = params.bgBrightness;
    this.trailBrightness = params.trailBrightness;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: params.antialias !== false, alpha: true });
    this.renderer.setSize(w, h);
    const pr = params.pixelRatio ?? 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pr));
    
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 12000);
    this.scene.fog = new THREE.FogExp2(0x060418, 0.0001);

    this.buildNebulaSky();
    this.buildStars();
    this.buildAuroras();
    this.bindVisibility();

    // camDist 是倍率（1.0 = 系统默认距离）
    const initialDist = this.system().camDist * (this.params.camDist ?? 1.0);
    this.camDist = initialDist;
    this.targetDist = initialDist;

    this.buildScene();
    this.applyBackgroundBrightness();
    this.applyTrailBrightness();

    this.resizeHandler = () => {
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', this.resizeHandler);

    this.animate();
  }

  /** 当前吸引子系统 */
  private system(): AttractorSystem {
    return SYSTEMS[this.params.systemKey] || SYSTEMS['Chen-Lee'];
  }

  /** 运行时更新参数 */
  public setTheme(theme: string) {
    this.isLightMode = theme === 'light';
    // 1. 隐藏宇宙背景、星星、极光
    if (this.skyMaterial) this.skyMaterial.visible = !this.isLightMode;
    if (this.starsMaterial) this.starsMaterial.visible = !this.isLightMode;
    if (this.auroras) {
      for (const aurora of this.auroras) aurora.visible = !this.isLightMode;
    }

    // 2. 核心修复：切换混合模式
    // 黑色背景下用 AdditiveBlending 发光；白色背景下用 NormalBlending 才能显出深色线条
    const blendingMode = this.isLightMode ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const line of this.lineMeshes) {
      const mat = line.material as THREE.LineBasicMaterial;
      mat.blending = blendingMode;
      mat.needsUpdate = true;
    }
    if (this.dots) {
      const mat = this.dots.material as THREE.PointsMaterial;
      mat.blending = blendingMode;
      mat.needsUpdate = true;
    }

    // 3. 调整粒子颜色
    this.applyTrailBrightness();
    
    // 4. 强制重绘
    if (this.renderer) {
      // 确保渲染器清除色是透明的，避免背景变黑
      
    }
  }

  updateParams(next: BackgroundParams) {
    const prev = this.params;
    this.params = { ...next };

    // 系统切换 → 重建
    if (prev.systemKey !== next.systemKey) {
      const newDist = this.system().camDist * (next.camDist ?? 1.0);
      this.camDist = newDist;
      this.targetDist = newDist;
      this.buildScene();
      this.applyTrailBrightness();
      return;
    }

    // camDist 倍率变化 → 平滑过渡
    if (prev.camDist !== next.camDist) {
      const newDist = this.system().camDist * (next.camDist ?? 1.0);
      this.targetDist = newDist;
    }

    // 重建场景的参数
    const needRebuild =
      prev.particleCount !== next.particleCount ||
      prev.trailLength !== next.trailLength ||
      prev.divergeAmt !== next.divergeAmt ||
      prev.reverseRatio !== next.reverseRatio;
    if (needRebuild) {
      const keep = prev.particleCount !== next.particleCount ? this.activeCount : null;
      this.buildScene(keep);
    }

    // 只改材质
    if (prev.dotSize !== next.dotSize && this.dots) {
      (this.dots.material as THREE.PointsMaterial).size = next.dotSize;
    }
    if (prev.trailOpacity !== next.trailOpacity) {
      for (const line of this.lineMeshes) {
        (line.material as THREE.LineBasicMaterial).opacity = next.trailOpacity;
      }
    }
    if (prev.bgBrightness !== next.bgBrightness) {
      this.bgBrightness = next.bgBrightness;
      this.applyBackgroundBrightness();
    }
    if (prev.trailBrightness !== next.trailBrightness) {
      this.trailBrightness = next.trailBrightness;
      this.applyTrailBrightness();
    }
    if (prev.followIdx !== next.followIdx) {
      // 无需特殊处理，animate 里会读
    }
  }

  // ==================== 背景层 ====================

  private buildNebulaSky() {
    const cvs = document.createElement('canvas');
    cvs.width = 2048; cvs.height = 1024;
    const ctx = cvs.getContext('2d')!;
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 1024);
    baseGrad.addColorStop(0, '#050414');
    baseGrad.addColorStop(0.45, '#0a0618');
    baseGrad.addColorStop(0.75, '#050310');
    baseGrad.addColorStop(1, '#020108');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 2048, 1024);

    const nebulae = [
      { x: 380, y: 300, r: 520, c: 'rgba(80,40,160,0.30)' },
      { x: 1500, y: 480, r: 600, c: 'rgba(20,60,140,0.28)' },
      { x: 900, y: 720, r: 460, c: 'rgba(120,30,130,0.22)' },
      { x: 1700, y: 220, r: 420, c: 'rgba(15,90,120,0.22)' },
      { x: 200, y: 780, r: 380, c: 'rgba(70,20,110,0.20)' },
      { x: 1100, y: 180, r: 340, c: 'rgba(30,40,130,0.25)' },
      { x: 650, y: 500, r: 300, c: 'rgba(140,50,90,0.12)' },
    ];
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.skyMaterial = new THREE.MeshBasicMaterial({
      map: tex, side: THREE.BackSide, depthWrite: false, fog: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 32), this.skyMaterial);
    this.scene.add(sky);
    if (this.isLightMode) sky.visible = false;
  }

  private buildStars() {
    if (this.isLightMode) return;
    const COUNT = 800;
    const pos = new Float32Array(COUNT * 3);
    const col = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 2400 + Math.random() * 1600;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      let h: number, s: number, l: number;
      if (Math.random() < 0.18) {
        h = 0.09 + Math.random() * 0.05; s = 0.55; l = 0.65 + Math.random() * 0.15;
      } else {
        h = 0.58 + Math.random() * 0.08; s = 0.25 + Math.random() * 0.25; l = 0.65 + Math.random() * 0.30;
      }
      const c = new THREE.Color().setHSL(h, s, l);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.starsMaterial = new THREE.PointsMaterial({
      size: 1.6, sizeAttenuation: false, vertexColors: true,
      transparent: true, opacity: 0.85, depthWrite: false, fog: false,
    });
    this.stars = new THREE.Points(geo, this.starsMaterial);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }

  private buildAuroras() {
    const vert = [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}',
    ].join('\n');
    const frag = [
      'uniform float uTime;',
      'uniform vec3  uColorBottom;',
      'uniform vec3  uColorMiddle;',
      'uniform vec3  uColorTop;',
      'uniform float uIntensity;',
      'uniform float uBrightness;',
      'varying vec2 vUv;',
      'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }',
      'float noise(vec2 p) {',
      '  vec2 i = floor(p); vec2 f = fract(p);',
      '  vec2 u = f * f * (3.0 - 2.0 * f);',
      '  return mix(',
      '    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),',
      '    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),',
      '    u.y);',
      '}',
      'float fbm(vec2 p) {',
      '  float v = 0.0; float a = 0.5;',
      '  for (int i = 0; i < 5; i++) {',
      '    v += a * noise(p); p = p * 2.0 + vec2(5.2, 1.3); a *= 0.5;',
      '  }',
      '  return v;',
      '}',
      'void main() {',
      '  vec2 uv = vUv; float time = uTime * 0.1;',
      '  float wx = fbm(uv * vec2(3.0, 1.5) + vec2(0.0, time));',
      '  float wy = fbm(uv * vec2(2.0, 2.5) + vec2(time * 0.5, 0.0));',
      '  vec2 warped = uv + vec2(wx, wy) * 0.3;',
      '  float n1 = fbm(warped * vec2(6.0, 0.8) + vec2(0.0, time));',
      '  float n2 = fbm(warped * vec2(20.0, 2.0) + vec2(0.0, time * 1.5));',
      '  float pattern = pow(n1 * 0.65 + n2 * 0.35, 1.3);',
      '  float vFade = smoothstep(0.0, 0.15, uv.y) * smoothstep(1.05, 0.5, uv.y);',
      '  float eFade = smoothstep(0.0, 0.05, uv.x) * smoothstep(1.0, 0.95, uv.x);',
      '  float alpha = pattern * vFade * eFade * uIntensity * uBrightness;',
      '  vec3 col = mix(uColorBottom, uColorMiddle, smoothstep(0.0, 0.5, uv.y));',
      '  col = mix(col, uColorTop, smoothstep(0.5, 1.0, uv.y));',
      '  gl_FragColor = vec4(col, alpha);',
      '}',
    ].join('\n');

    const makeBand = (opt: {
      radius: number; height: number; yBase: number; spanAngle: number;
      colorBottom: string; colorMiddle: string; colorTop: string;
      intensity: number; tiltZ: number;
    }) => {
      const segs = 120;
      const geo = new THREE.PlaneGeometry(1, 1, segs, 2);
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      const newPos: number[] = [];
      const newUv: number[] = [];
      for (let i = 0; i < posAttr.count; i++) {
        const u = uvAttr.getX(i);
        const v = uvAttr.getY(i);
        const theta = (u - 0.5) * opt.spanAngle;
        newPos.push(Math.sin(theta) * opt.radius, (v - 0.5) * opt.height, Math.cos(theta) * opt.radius);
        newUv.push(u, v);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(newPos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(newUv, 2));

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColorBottom: { value: new THREE.Color(opt.colorBottom) },
          uColorMiddle: { value: new THREE.Color(opt.colorMiddle) },
          uColorTop: { value: new THREE.Color(opt.colorTop) },
          uIntensity: { value: opt.intensity },
          uBrightness: { value: 1.0 },
        },
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = opt.yBase;
      mesh.rotation.z = opt.tiltZ;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      if (this.isLightMode) mesh.visible = false;
      this.auroras.push(mesh);
    };

    makeBand({ radius: 4800, height: 2400, yBase: -400, spanAngle: Math.PI * 1.75,
      colorBottom: '#ff6090', colorMiddle: '#10ffb0', colorTop: '#10ffd0',
      intensity: 0.80, tiltZ: 0.04 });
    makeBand({ radius: 5400, height: 2800, yBase: 200, spanAngle: Math.PI * 1.55,
      colorBottom: '#10ffd0', colorMiddle: '#a060ff', colorTop: '#5060ff',
      intensity: 0.62, tiltZ: -0.03 });
    makeBand({ radius: 6000, height: 3200, yBase: 900, spanAngle: Math.PI * 1.35,
      colorBottom: '#a060ff', colorMiddle: '#ff70c0', colorTop: '#ff90d0',
      intensity: 0.48, tiltZ: 0.05 });
  }

  private applyBackgroundBrightness() {
    if (this.skyMaterial) this.skyMaterial.color.setScalar(this.bgBrightness);
    if (this.starsMaterial) {
      this.starsMaterial.opacity = Math.min(1, 0.85 * this.bgBrightness);
      this.starsMaterial.size = 1.6 * Math.min(2, Math.max(0.4, this.bgBrightness));
    }
    for (const a of this.auroras) {
      (a.material as THREE.ShaderMaterial).uniforms.uBrightness.value = this.bgBrightness;
    }
  }

  private applyTrailBrightness() {
    if (this.isLightMode) {
      // 亮色模式：高对比深蓝色，不透明度调高，使用普通混合
      const darkColor = new THREE.Color('#1e293b'); 
      for (const line of this.lineMeshes) {
        const mat = line.material as THREE.LineBasicMaterial;
        mat.color.copy(darkColor);
        mat.opacity = 0.8;
        mat.blending = THREE.NormalBlending;
        mat.needsUpdate = true;
      }
      if (this.dots) {
        const mat = this.dots.material as THREE.PointsMaterial;
        mat.color.copy(darkColor);
        mat.opacity = 0.8;
        mat.blending = THREE.NormalBlending;
        mat.needsUpdate = true;
      }
    } else {
      // 暗色模式：原版发光白
      const brightColor = new THREE.Color('#ffffff');
      for (const line of this.lineMeshes) {
        const mat = line.material as THREE.LineBasicMaterial;
        mat.color.copy(brightColor).multiplyScalar(this.trailBrightness);
        mat.opacity = 1.0;
        mat.blending = THREE.AdditiveBlending;
        mat.needsUpdate = true;
      }
      if (this.dots) {
        const mat = this.dots.material as THREE.PointsMaterial;
        mat.color.copy(brightColor).multiplyScalar(this.trailBrightness);
        mat.opacity = 1.0;
        mat.blending = THREE.AdditiveBlending;
        mat.needsUpdate = true;
      }
    }
  }

  // ==================== 粒子场景 ====================

  private buildScene(keepActiveCount: number | null = null) {
    // 清理旧对象
    for (const line of this.lineMeshes) {
      this.scene.remove(line);
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    if (this.dots) {
      this.scene.remove(this.dots);
      this.dotGeo?.dispose();
      (this.dots.material as THREE.Material).dispose();
    }
    this.particles = [];
    this.lineMeshes = [];

    const sys = this.system();
    const pCount = this.params.particleCount;
    const trailLen = this.params.trailLength;

    for (let i = 0; i < pCount; i++) {
      const hue = (i / pCount) * 60 + sys.hue - 30;
      const p = new Particle(
        sys, this.params.systemKey, hue, i, pCount,
        this.params.divergeAmt, this.params.reverseRatio, trailLen
      );
      this.particles.push(p);

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
      geo.setDrawRange(0, 0);
      const colors = new Float32Array(trailLen * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.LineBasicMaterial({
        color: this.isLightMode ? 0x1e293b : 0xffffff,
        blending: this.isLightMode ? THREE.NormalBlending : THREE.AdditiveBlending,
        opacity: this.isLightMode ? 0.8 : 1.0,
        transparent: true,
        vertexColors: true,
        transparent: true,
        opacity: this.params.trailOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
      this.lineMeshes.push(line);
    }

    this.dotGeo = new THREE.BufferGeometry();
    const dotPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      dotPos[i * 3] = 1e6; dotPos[i * 3 + 1] = 1e6; dotPos[i * 3 + 2] = 1e6;
    }
    this.dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPos, 3));

    if (!this.dotTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,220,120,0.7)');
      g.addColorStop(1, 'rgba(255,180,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      this.dotTex = new THREE.CanvasTexture(c);
    }

    this.dots = new THREE.Points(this.dotGeo, new THREE.PointsMaterial({
      size: this.params.dotSize,
      map: this.dotTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    }));
    this.dots.frustumCulled = false;
    this.scene.add(this.dots);

    this.activeCount =
      keepActiveCount !== null && keepActiveCount <= pCount ? keepActiveCount : pCount;
    this.updateColors();
    this.applyTrailBrightness();
    this.releaseCounter = 0;
  }

  private updateColors() {
    for (let i = 0; i < this.activeCount; i++) {
      const p = this.particles[i];
      const geo = this.lineMeshes[i].geometry;
      const colors = geo.attributes.color.array as Float32Array;
      const baseHue = ((p.hue + this.colorShift) % 360 + 360) % 360;
      const c = new THREE.Color().setHSL(baseHue / 360, 0.95, 0.62);
      const count = Math.max(1, p.count);
      for (let k = 0; k < p.count; k++) {
        const t = k / count;
        const alpha = 0.15 + t * 0.85;
        colors[k * 3] = c.r * alpha;
        colors[k * 3 + 1] = c.g * alpha;
        colors[k * 3 + 2] = c.b * alpha;
      }
      geo.attributes.color.needsUpdate = true;
    }
  }

  // ==================== 主循环 ====================

  private animate = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.rafId = requestAnimationFrame(this.animate);
      return;
    }
    if (this.disposed) return;

    // 帧率限制：按 params.targetFps（0 = 停）
    const tfp = this.params.targetFps ?? 30;
    if (tfp <= 0) {
      // 停止动画（只渲染一次静止画面）
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const interval = 1000 / tfp;
    const now = performance.now();
    if (now - this.lastFrameTime < interval) {
      this.rafId = requestAnimationFrame(this.animate);
      return;
    }
    this.lastFrameTime = now;

    // 相机自动缓慢旋转
    this.targetYaw += 0.0008;
    this.yaw += (this.targetYaw - this.yaw) * 0.05;
    this.pitch += (this.targetPitch - this.pitch) * 0.05;
    this.camDist += (this.targetDist - this.camDist) * 0.08;

    if (this.stars) {
      this.stars.rotation.y += 0.00008;
      this.stars.rotation.x += 0.00003;
    }

    this.auroraTime += 0.016;
    for (const a of this.auroras) {
      (a.material as THREE.ShaderMaterial).uniforms.uTime.value = this.auroraTime;
    }

    // 暂停：跳过粒子推进和释放，但相机/星星/极光继续
    const paused = this.params.paused === true;

    // 粒子释放（暂停时跳过）
    if (!paused && this.activeCount < this.particles.length) {
      this.releaseCounter++;
      if (this.releaseCounter >= RELEASE_INTERVAL) {
        this.releaseCounter = 0;
        this.activeCount++;
      }
    }

    const speedMul = this.params.speedMul;
    const steps = speedMul <= 0 ? 0 : Math.max(1, Math.round(BASE_STEPS * speedMul));
    const dotArr = this.dotGeo?.attributes.position.array as Float32Array | undefined;

    for (let i = 0; i < this.activeCount; i++) {
      const p = this.particles[i];
      // 暂停时不推进粒子（轨迹不延长），但保留当前画面
      if (!paused && steps > 0) this.stepParticle(p, steps);

      const geo = this.lineMeshes[i].geometry;
      geo.setDrawRange(0, p.count);
      geo.attributes.position.needsUpdate = true;

      if (dotArr) {
        const sys = p.system;
        const scale = sys.scale;
        const c = sys.center || [0, 0, 0];
        const rot = sys.rotY || 0;
        const rc = Math.cos(rot), rs = Math.sin(rot);
        const px = p.x - c[0], py = p.y - c[1], pz = p.z - c[2];
        dotArr[i * 3] = (px * rc + pz * rs) * scale;
        dotArr[i * 3 + 1] = py * scale;
        dotArr[i * 3 + 2] = (-px * rs + pz * rc) * scale;
      }
    }
    if (this.dotGeo) this.dotGeo.attributes.position.needsUpdate = true;

    this.colorShift += 0.6;
    if (this.colorShift > 360) this.colorShift -= 360;
    this.frameCount++;
    if (this.frameCount % 2 === 0) this.updateColors();

    // 跟随
    if (this.params.followMode && this.activeCount > 0 && dotArr) {
      const fi = Math.min(this.params.followIdx, this.activeCount - 1) * 3;
      const tx = dotArr[fi], ty = dotArr[fi + 1], tz = dotArr[fi + 2];
      const dx = tx - this.followPos.x, dy = ty - this.followPos.y, dz = tz - this.followPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const k = Math.min(0.08, 0.02 + dist * 0.002);
      this.followPos.x += dx * k;
      this.followPos.y += dy * k;
      this.followPos.z += dz * k;
    } else {
      this.followPos.set(0, 0, 0);
    }

    this.camera.position.set(
      this.followPos.x + this.camDist * Math.cos(this.pitch) * Math.cos(this.yaw),
      this.followPos.y + this.camDist * Math.sin(this.pitch),
      this.followPos.z + this.camDist * Math.cos(this.pitch) * Math.sin(this.yaw)
    );
    this.camera.lookAt(this.followPos.x, this.followPos.y, this.followPos.z);

    this.totalSteps += steps;
    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.animate);
  };

  private stepParticle(p: Particle, steps: number) {
    const sys = p.system;
    const dt = sys.dt;
    const scale = sys.scale;
    const c = sys.center || [0, 0, 0];
    const rot = sys.rotY || 0;
    const rc = Math.cos(rot), rs = Math.sin(rot);
    const tNow = this.totalSteps * 0.0005;
    const ph = p.perturbPhase;

    p.x += Math.sin(tNow * 3.7 + ph) * 0.003;
    p.y += Math.cos(tNow * 5.3 + ph * 1.3) * 0.003;
    p.z += Math.sin(tNow * 4.1 + ph * 1.7) * 0.003;

    for (let s = 0; s < steps; s++) {
      const res = rk4(sys, p.x, p.y, p.z, dt);
      const nx = res[0], ny = res[1], nz = res[2];
      if (
        !Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz) ||
        Math.abs(nx) > ESCAPE_THRESHOLD ||
        Math.abs(ny) > ESCAPE_THRESHOLD ||
        Math.abs(nz) > ESCAPE_THRESHOLD
      ) {
        const init = sys.init();
        p.x = init[0]; p.y = init[1]; p.z = init[2];
        p.positions.fill(NaN);
        p.count = 0;
        break;
      }
      p.x = nx; p.y = ny; p.z = nz;
      const px = nx - c[0], py = ny - c[1], pz = nz - c[2];
      const dx = (px * rc + pz * rs) * scale;
      const dy = py * scale;
      const dz = (-px * rs + pz * rc) * scale;
      const len = p.positions.length / 3;
      if (p.count < len) {
        p.positions[p.count * 3] = dx;
        p.positions[p.count * 3 + 1] = dy;
        p.positions[p.count * 3 + 2] = dz;
        p.count++;
      } else {
        p.positions.copyWithin(0, 3);
        p.positions[(len - 1) * 3] = dx;
        p.positions[(len - 1) * 3 + 1] = dy;
        p.positions[(len - 1) * 3 + 2] = dz;
      }
    }
  }

  // ==================== 清理 ====================

  private visibilityHandler: (() => void) | null = null;

  /** 绑定 visibilitychange：页面隐藏时彻底停 RAF，切回时恢复 */
  private bindVisibility() {
    if (typeof document === 'undefined') return;
    this.visibilityHandler = () => {
      if (document.hidden) {
        cancelAnimationFrame(this.rafId);
      } else if (!this.disposed) {
        this.rafId = requestAnimationFrame(this.animate);
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    window.removeEventListener('resize', this.resizeHandler);

    for (const line of this.lineMeshes) {
      this.scene.remove(line);
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    if (this.dots) {
      this.scene.remove(this.dots);
      this.dotGeo?.dispose();
      (this.dots.material as THREE.Material).dispose();
    }
    if (this.dotTex) this.dotTex.dispose();
    if (this.skyMaterial) this.skyMaterial.dispose();
    if (this.starsMaterial) this.starsMaterial.dispose();
    for (const a of this.auroras) {
      a.geometry.dispose();
      (a.material as THREE.Material).dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
