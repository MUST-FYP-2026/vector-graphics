import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 恢复 Python 端预处理逻辑（去除 debug 图片和日志） ====================

# 1.1 恢复 preprocessor.py（如果是被误删的）
p_prep = base / "vectorizer" / "app" / "services" / "preprocessor.py"
if not p_prep.exists():
    content = '''"""
图像矢量化前的预处理模块。
核心策略：双边滤波降噪 + 快速 K-Means 量化 + 饱和度补偿。
"""

import cv2
import numpy as np

def preprocess_image(image: np.ndarray, color_precision: int = 6) -> np.ndarray:
    if image.shape[2] == 4:
        image = cv2.cvtColor(image, cv2.COLOR_BGRA2BGR)

    filtered = cv2.bilateralFilter(image, d=9, sigmaColor=30, sigmaSpace=30)
    lab = cv2.cvtColor(filtered, cv2.COLOR_BGR2LAB)
    h, w = lab.shape[:2]
    MAX_PIXELS = 500_000
    if h * w > MAX_PIXELS:
        scale = (MAX_PIXELS / (h * w)) ** 0.5
        small_lab = cv2.resize(lab, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    else:
        small_lab = lab
        
    Z = small_lab.reshape((-1, 3)).astype(np.float32)
    k = max(16, min(128, int(color_precision * 16)))
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 10, 1.0)
    _, _, centers = cv2.kmeans(Z, k, None, criteria, 1, cv2.KMEANS_PP_CENTERS)
    
    flat_lab = lab.reshape((-1, 3)).astype(np.float32)
    labels_flat = np.zeros(flat_lab.shape[0], dtype=np.int32)
    batch_size = 500_000
    for i in range(0, flat_lab.shape[0], batch_size):
        batch = flat_lab[i:i+batch_size]
        distances = np.linalg.norm(batch[:, None, :] - centers[None, :, :], axis=2)
        labels_flat[i:i+batch_size] = np.argmin(distances, axis=1)
        
    centers = np.uint8(centers)
    quantized = centers[labels_flat].reshape(lab.shape)
    result = cv2.cvtColor(quantized, cv2.COLOR_LAB2BGR)
    
    hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype("float32")
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.15, 0, 255)
    result = cv2.cvtColor(hsv.astype("uint8"), cv2.COLOR_HSV2BGR)
    
    return result
'''
    p_prep.write_text(content, encoding="utf-8")
    print("+ 恢复了 preprocessor.py")

# 1.2 恢复 vtracer_engine.py（不再保存 debug 图片，不发日志）
p_eng = base / "vectorizer" / "app" / "services" / "engines" / "vtracer_engine.py"
t_eng = p_eng.read_text(encoding="utf-8")

# 确保有 import
if "from app.services.preprocessor import preprocess_image" not in t_eng:
    t_eng = t_eng.replace("import vtracer", "import vtracer\nfrom app.services.preprocessor import preprocess_image")
if "import cv2" not in t_eng:
    t_eng = t_eng.replace("import io", "import io\nimport cv2")

# 替换那段恶心的 debug 代码为纯净的预处理调用
old_block = re.search(r"# 执行预处理.*?# ===============================", t_eng, flags=re.DOTALL)
if old_block:
    new_block = """# 执行预处理
        if getattr(options, 'use_preprocess', False):
            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ==============================="""
    t_eng = t_eng.replace(old_block.group(0), new_block)
elif "if getattr(options, 'use_preprocess', False):" not in t_eng:
    # 如果连代码都没了，强行插入
    t_eng = t_eng.replace(
        "        buf = io.BytesIO()",
        """        # 执行预处理
        if getattr(options, 'use_preprocess', False):
            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))

        buf = io.BytesIO()"""
    )

# 清理遗留的 img.save 等调试代码
t_eng = t_eng.replace('            img.save("debug_preprocessed.png")\n', '')
t_eng = t_eng.replace('            print("[Vectorizer] 预处理已触发！正在执行双边滤波和 K-Means...", flush=True)\n', '')
t_eng = t_eng.replace('            print("[Vectorizer] 已保存预处理中间图 debug_preprocessed.png", flush=True)\n', '')
t_eng = t_eng.replace('            print("[Vectorizer] 未开启预处理，直接走原生 VTracer。", flush=True)\n', '')

p_eng.write_text(t_eng, encoding="utf-8")
print("+ vtracer_engine.py 恢复了处理逻辑，并移除了图片保存和终端打印")

# 1.3 恢复 schemas.py / base.py / routes.py
p_schema = base / "vectorizer" / "app" / "api" / "schemas.py"
t_schema = p_schema.read_text(encoding="utf-8")
if "use_preprocess" not in t_schema:
    t_schema = re.sub(r"(color_precision:\s*int\s*=\s*Field\(.*?\))", r"\1\n    use_preprocess: bool = False", t_schema, count=1)
    p_schema.write_text(t_schema, encoding="utf-8")

p_base = base / "vectorizer" / "app" / "services" / "engines" / "base.py"
t_base = p_base.read_text(encoding="utf-8")
if "use_preprocess" not in t_base:
    t_base = t_base.replace("    path_precision: int = 3", "    path_precision: int = 3\n    use_preprocess: bool = False")
    p_base.write_text(t_base, encoding="utf-8")

p_routes = base / "vectorizer" / "app" / "api" / "routes.py"
t_routes = p_routes.read_text(encoding="utf-8")
if "use_preprocess=p.use_preprocess" not in t_routes:
    t_routes = t_routes.replace("        path_precision=p.path_precision,", "        path_precision=p.path_precision,\n        use_preprocess=p.use_preprocess,")
    p_routes.write_text(t_routes, encoding="utf-8")

print("+ Python 参数链路已恢复")

# 删除旧的 debug 图片
debug_img = base / "vectorizer" / "debug_preprocessed.png"
if debug_img.exists():
    debug_img.unlink()
    print("- 删除了遗留的 debug_preprocessed.png")


# ==================== 2. 恢复前端开关 ====================

p_page = base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")
if "const [usePreprocess, setUsePreprocess] = useState(false);" not in t_page:
    t_page = t_page.replace("const [isCustomMode, setIsCustomMode] = useState(false);", "const [isCustomMode, setIsCustomMode] = useState(false);\n  const [usePreprocess, setUsePreprocess] = useState(false);")
    t_page = t_page.replace("""                onModeChange={(v) => {
                  setMode(v as ModeKey);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}""", """                onModeChange={(v) => {
                  setMode(v as ModeKey);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}
                usePreprocess={usePreprocess}
                onTogglePreprocess={setUsePreprocess}""")
    t_page = t_page.replace(": await convertImage(file, isCustomMode ? customParams : MODES[mode].params, controller.signal);", ": await convertImage(file, { ...(isCustomMode ? customParams : MODES[mode].params), use_preprocess: usePreprocess }, controller.signal);")
    p_page.write_text(t_page, encoding="utf-8")
    print("+ page.tsx 恢复了预处理开关逻辑")

p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")
if "onTogglePreprocess" not in t_panel:
    t_panel = t_panel.replace("""  /** 档位切换 */
  onModeChange?: (mode: string) => void;
}""", """  /** 档位切换 */
  onModeChange?: (mode: string) => void;
  /** 是否启用预处理 */
  usePreprocess?: boolean;
  /** 切换预处理开关 */
  onTogglePreprocess?: (val: boolean) => void;
}""")
    t_panel = t_panel.replace("""  mode,
  modes,
  onModeChange,
}: ImageInfoPanelProps) {""", """  mode,
  modes,
  onModeChange,
  usePreprocess,
  onTogglePreprocess,
}: ImageInfoPanelProps) {""")
    
    # 插入开关 UI
    toggle_ui = """
          {/* AI 预处理开关 */}
          {onTogglePreprocess && (
            <div className="flex items-center justify-between py-2 border-t border-white/5 mt-1">
              <span className="text-xs text-white/80 flex flex-col gap-0.5">
                <span>启用 AI 图像预处理</span>
                <span className="text-[10px] text-white/40">平滑噪点，减少碎片路径</span>
              </span>
              <button
                onClick={() => onTogglePreprocess(!usePreprocess)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                  usePreprocess ? 'bg-[#f9cf00]' : 'bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    usePreprocess ? 'translate-x-2' : '-translate-x-2'
                  }`}
                />
              </button>
            </div>
          )}"""
    t_panel = t_panel.replace("""          {/* 预设快捷按钮 */}""", toggle_ui + "\n\n          {/* 预设快捷按钮 */}")
    p_panel.write_text(t_panel, encoding="utf-8")
    print("+ image-info-panel.tsx 恢复了开关 UI")
