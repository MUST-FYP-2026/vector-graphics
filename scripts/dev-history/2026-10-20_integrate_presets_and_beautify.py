import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 修改 page.tsx ====================
p1 = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t1 = p1.read_text(encoding="utf-8")

# 1.1 移除外部的 VTracer 三档选择器
old_mode_sel = """                      <EngineSelector value={engine} onChange={setEngine} />
                      {engine === 'vtracer' ? (
                        <ModeSelector value={mode} onChange={setMode} />
                      ) : (
                        <SupersvgModeSelector value={svgMode} onChange={setSvgMode} />
                      )}"""
new_mode_sel = """                      <EngineSelector value={engine} onChange={setEngine} />
                      {engine === 'supersvg' && (
                        <SupersvgModeSelector value={svgMode} onChange={setSvgMode} />
                      )}"""
if old_mode_sel in t1:
    t1 = t1.replace(old_mode_sel, new_mode_sel)
    print("+ page.tsx: 移除了外部的 VTracer 档位选择器")

# 1.2 给 ImageInfoPanel 传入 mode, modes, onModeChange
old_panel_props = """                params={engine === 'supersvg' ? { path_num: SUPERSVG_MODES[svgMode].path_num } : undefined}"""
new_panel_props = """                params={engine === 'supersvg' ? { path_num: SUPERSVG_MODES[svgMode].path_num } : undefined}
                mode={mode}
                modes={MODES}
                onModeChange={(v) => {
                  setMode(v);
                  setCustomParams({ ...MODES[v as ModeKey].params });
                  setIsCustomMode(false);
                }}"""
if old_panel_props in t1:
    t1 = t1.replace(old_panel_props, new_panel_props)
    print("+ page.tsx: 将 mode 状态和切换回调传入面板")

p1.write_text(t1, encoding="utf-8")


# ==================== 2. 修改 image-info-panel.tsx ====================
p2 = base / "components" / "tools" / "image-info-panel.tsx"
t2 = p2.read_text(encoding="utf-8")

# 2.1 扩展 Props 接口
old_props = """  customParams?: Record<string, number>;
  /** 参数改变时的回调 */
  onParamChange?: (key: string, val: number) => void;
  /** 恢复默认 */
  onResetParams?: () => void;
}"""
new_props = """  customParams?: Record<string, number>;
  /** 参数改变时的回调 */
  onParamChange?: (key: string, val: number) => void;
  /** 恢复默认 */
  onResetParams?: () => void;
  /** 当前档位 key */
  mode?: string;
  /** 所有档位配置 */
  modes?: Record<string, { label: string }>;
  /** 档位切换 */
  onModeChange?: (mode: string) => void;
}"""
if old_props in t2:
    t2 = t2.replace(old_props, new_props, 1)

# 2.2 解构新 Props
old_destructure = """  customParams,
  onParamChange,
  onResetParams,
}: ImageInfoPanelProps) {"""
new_destructure = """  customParams,
  onParamChange,
  onResetParams,
  mode,
  modes,
  onModeChange,
}: ImageInfoPanelProps) {"""
if old_destructure in t2:
    t2 = t2.replace(old_destructure, new_destructure, 1)

# 2.3 替换原本显示 mode 文本的地方，改为显示预设按钮组
old_mode_row = """      {variant === 'upscale' ? (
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
      )}"""
new_mode_row = """      {variant === 'upscale' ? (
        <>
          <InfoRow label="模型" value={modeLabel} />
          {info && params?.model && <InfoRow label="架构" value={String(params.model).replace('RealESRGAN_', '')} />}
          {info && params?.scale && (
             <InfoRow label="预计输出" value={`${Math.round(info.width * parseInt(String(params.scale)))} × ${Math.round(info.height * parseInt(String(params.scale)))}`} />
          )}
          {params?.scale && <InfoRow label="倍率" value={String(params.scale)} />}
        </>
      ) : (
        <>
          {/* 预设快捷按钮 */}
          {modes && mode && onModeChange && (
            <div className="flex gap-1.5 mb-3 mt-1.5">
              {Object.entries(modes).map(([k, m]) => (
                <button
                  key={k}
                  onClick={() => onModeChange(k)}
                  className={`flex-1 py-1.5 rounded-md text-[11px] font-medium transition-colors border ${
                    mode === k
                      ? 'bg-[#f9cf00]/15 border-[#f9cf00]/50 text-[#f9cf00]'
                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}"""
if old_mode_row in t2:
    t2 = t2.replace(old_mode_row, new_mode_row)
    print("+ image-info-panel.tsx: 移除了多余文本，加入漂亮的预设按钮组")

# 2.4 美化滑杆 (替换原本的 input type="range")
old_slider = """                  <input 
                    type="range" 
                    min={item.min} 
                    max={item.max} 
                    step={item.step}
                    value={customParams[item.key] || 0}
                    onChange={(e) => onParamChange(item.key, Number(e.target.value))}
                    className="w-full accent-[#f9cf00] h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
                  />"""
new_slider = """                  <input 
                    type="range" 
                    min={item.min} 
                    max={item.max} 
                    step={item.step}
                    value={customParams[item.key] || 0}
                    onChange={(e) => onParamChange(item.key, Number(e.target.value))}
                    className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer 
                               [&::-webkit-slider-thumb]:appearance-none 
                               [&::-webkit-slider-thumb]:w-3.5 
                               [&::-webkit-slider-thumb]:h-3.5 
                               [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                               [&::-webkit-slider-thumb]:rounded-full 
                               [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.6)]
                               [&::-webkit-slider-thumb]:transition-transform
                               hover:[&::-webkit-slider-thumb]:scale-125"
                  />"""
if old_slider in t2:
    t2 = t2.replace(old_slider, new_slider)
    print("+ image-info-panel.tsx: 滑杆 UI 美化完成")

p2.write_text(t2, encoding="utf-8")