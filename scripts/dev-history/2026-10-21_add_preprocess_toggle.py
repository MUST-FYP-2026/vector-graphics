from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 修改 Python 后端 ====================
# 1.1 在 schemas.py 接收参数
p_schema = base / "vectorizer" / "app" / "api" / "schemas.py"
t_schema = p_schema.read_text(encoding="utf-8")
if "use_preprocess" not in t_schema:
    # 插在 color_precision 附近
    t_schema = t_schema.replace(
        "color_precision: int = 6",
        "color_precision: int = 6\n    use_preprocess: bool = False"
    )
    p_schema.write_text(t_schema, encoding="utf-8")
    print("+ schemas.py: 添加了 use_preprocess 参数接收")

# 1.2 在 vtracer_engine.py 里控制是否执行预处理
p_eng = base / "vectorizer" / "app" / "services" / "engines" / "vtracer_engine.py"
t_eng = p_eng.read_text(encoding="utf-8")

old_preprocess = """        # 执行预处理（直接传入颜色精度）
        cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
        
        # 将 OpenCV 图像转回 PIL 格式 (BGR -> RGB)
        img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))"""
new_preprocess = """        # 执行预处理（根据前端开关决定是否启用）
        if getattr(options, 'use_preprocess', False):
            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            # 将 OpenCV 图像转回 PIL 格式 (BGR -> RGB)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))"""

if old_preprocess in t_eng:
    t_eng = t_eng.replace(old_preprocess, new_preprocess)
    p_eng.write_text(t_eng, encoding="utf-8")
    print("+ vtracer_engine.py: 增加了预处理开关判断")
else:
    # 兼容可能有细微差异的文本
    if "if getattr(options, 'use_preprocess', False):" not in t_eng:
        print("WARN: vtracer_engine.py 未匹配到预处理代码块，请手动检查")


# ==================== 2. 修改前端 page.tsx ====================
p_page = base / "frontend" / "src" / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t_page = p_page.read_text(encoding="utf-8")

# 2.1 增加 usePreprocess 状态
if "const [usePreprocess, setUsePreprocess] = useState" not in t_page:
    t_page = t_page.replace(
        "const [isCustomMode, setIsCustomMode] = useState(false);",
        "const [isCustomMode, setIsCustomMode] = useState(false);\n  const [usePreprocess, setUsePreprocess] = useState(false);"
    )

# 2.2 发送请求时附带参数
old_req = "params: JSON.stringify(isCustomMode ? customParams : MODES[mode].params),"
new_req = "params: JSON.stringify({ ...(isCustomMode ? customParams : MODES[mode].params), use_preprocess: usePreprocess }),"
if old_req in t_page:
    t_page = t_page.replace(old_req, new_req)
    print("+ page.tsx: 请求参数中注入了 use_preprocess")

# 2.3 传给 ImageInfoPanel
old_props = """                onModeChange={(v) => {
                  setMode(v as ModeKey);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}"""
new_props = """                onModeChange={(v) => {
                  setMode(v as ModeKey);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}
                usePreprocess={usePreprocess}
                onTogglePreprocess={setUsePreprocess}"""
if old_props in t_page:
    t_page = t_page.replace(old_props, new_props)
    print("+ page.tsx: 将开关状态传给面板")

p_page.write_text(t_page, encoding="utf-8")


# ==================== 3. 修改前端 image-info-panel.tsx ====================
p_panel = base / "frontend" / "src" / "components" / "tools" / "image-info-panel.tsx"
t_panel = p_panel.read_text(encoding="utf-8")

# 3.1 Props 接口扩展
old_panel_props = """  /** 档位切换 */
  onModeChange?: (mode: string) => void;
}"""
new_panel_props = """  /** 档位切换 */
  onModeChange?: (mode: string) => void;
  /** 是否启用预处理 */
  usePreprocess?: boolean;
  /** 切换预处理开关 */
  onTogglePreprocess?: (val: boolean) => void;
}"""
if old_panel_props in t_panel:
    t_panel = t_panel.replace(old_panel_props, new_panel_props)

# 3.2 解构参数
old_destructure = """  mode,
  modes,
  onModeChange,
}: ImageInfoPanelProps) {"""
new_destructure = """  mode,
  modes,
  onModeChange,
  usePreprocess,
  onTogglePreprocess,
}: ImageInfoPanelProps) {"""
if old_destructure in t_panel:
    t_panel = t_panel.replace(old_destructure, new_destructure)

# 3.3 在预设按钮组下方添加 Toggle 开关 UI
old_preset = """          {/* 预设快捷按钮 */}
          {modes && mode && onModeChange && (
            <div className="flex gap-1.5 mb-2 mt-2">
              {Object.entries(modes).map(([k, m]) => (
                <button
                  key={k}
                  onClick={() => onModeChange(k)}
                  className={`flex-1 py-1.5 rounded-md text-[11px] font-medium transition-colors border ${
                    mode === k
                      ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}"""

new_preset = """          {/* 预设快捷按钮 */}
          {modes && mode && onModeChange && (
            <div className="flex gap-1.5 mb-3 mt-2">
              {Object.entries(modes).map(([k, m]) => (
                <button
                  key={k}
                  onClick={() => onModeChange(k)}
                  className={`flex-1 py-1.5 rounded-md text-[11px] font-medium transition-colors border ${
                    mode === k
                      ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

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

if old_preset in t_panel:
    t_panel = t_panel.replace(old_preset, new_preset)
    print("+ image-info-panel.tsx: 添加了好看的 Toggle 开关 UI")

p_panel.write_text(t_panel, encoding="utf-8")