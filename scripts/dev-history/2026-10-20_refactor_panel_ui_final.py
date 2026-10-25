import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# ==================== 1. 彻底移除左侧的 ModeSelector ====================
p1 = base / "app" / "(main)" / "tools" / "image-to-svg" / "page.tsx"
t1 = p1.read_text(encoding="utf-8")

# 使用正则匹配，兼容可能存在的换行和空格
pattern = r"\{engine === 'vtracer' \? \(\s*<ModeSelector.*?/>\s*\) : \(\s*<SupersvgModeSelector.*?/>\s*\)\}"
t1_new = re.sub(pattern, "{engine === 'supersvg' && (\n                        <SupersvgModeSelector value={svgMode} onChange={setSvgMode} />\n                      )}", t1, flags=re.DOTALL)

if t1_new != t1:
    p1.write_text(t1_new, encoding="utf-8")
    print("+ page.tsx: 成功移除了左侧多余的档位选择器")
else:
    print("WARN: 未匹配到左侧档位选择器，可能已经被删除了")


# ==================== 2. 重构面板UI与文字颜色 ====================
p2 = base / "components" / "tools" / "image-info-panel.tsx"
t2 = p2.read_text(encoding="utf-8")

# 2.1 提亮 InfoRow 的颜色
old_inforow = """      <span className="flex items-center gap-1.5 text-white/40 shrink-0">
        {icon}
        {label}
      </span>
      <span className="text-white/80 text-right truncate max-w-[160px]">{value}</span>"""
new_inforow = """      <span className="flex items-center gap-1.5 text-white/70 shrink-0">
        {icon}
        {label}
      </span>
      <span className="text-white font-medium text-right truncate max-w-[160px]">{value}</span>"""
if old_inforow in t2:
    t2 = t2.replace(old_inforow, new_inforow)
    print("+ image-info-panel.tsx: 提亮了文字颜色")

# 2.2 重构当前档位、预设、高级参数、预计的结构
# 找到原本的大块代码
pattern_section = r"<SectionTitle>\{variant === 'upscale' \? '处理设置' : t\.currentMode\}</SectionTitle>.*?<SectionTitle>\{t\.process\}</SectionTitle>"
# 我们直接替换从 `<SectionTitle>{variant === 'upscale' ? '处理设置' : t.currentMode}</SectionTitle>` 
# 到 `<InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />` 之间的代码

old_section = """      <SectionTitle>{variant === 'upscale' ? '处理设置' : t.currentMode}</SectionTitle>
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}
      {variant === 'upscale' ? (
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
      )}
      <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />"""

new_section = """      <SectionTitle>{variant === 'upscale' ? '处理设置' : t.currentMode}</SectionTitle>
      
      {variant === 'convert' && engine && (
        <InfoRow label={t.engine} value={engine === 'supersvg' ? 'SuperSVG' : 'VTracer'} icon={<Layers className="w-3 h-3" />} />
      )}

      {variant === 'upscale' ? (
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
          )}

          {/* 高级参数设置区（移到这里） */}
          {customParams && onParamChange && (
            <div className="mt-3 border-t border-white/10 pt-3">
              <button 
                onClick={() => setAdvOpen(!advOpen)}
                className="flex items-center justify-between w-full text-xs font-medium text-white/80 hover:text-white transition-colors mb-2"
              >
                <span className="flex items-center gap-1.5"><SlidersHorizontal className="w-3.5 h-3.5" /> 高级参数</span>
                <span className="text-[10px] text-white/50">{advOpen ? '收起' : '展开'}</span>
              </button>
              
              {advOpen && (
                <div className="space-y-4 pt-2">
                  {[
                    { key: 'color_precision', label: '颜色精度', min: 1, max: 8, step: 1 },
                    { key: 'layer_difference', label: '图层差异', min: 1, max: 16, step: 1 },
                    { key: 'filter_speckle', label: '噪点过滤', min: 0, max: 10, step: 1 },
                    { key: 'length_threshold', label: '曲线平滑', min: 0.5, max: 10, step: 0.5 },
                  ].map(item => (
                    <div key={item.key}>
                      <div className="flex justify-between text-[11px] mb-2">
                        <span className="text-white/70">{item.label}</span>
                        <span className="text-[#f9cf00] font-medium">{customParams[item.key]}</span>
                      </div>
                      
                      {/* 美化后的滑杆 */}
                      <div className="relative flex items-center w-full h-4">
                        <input 
                          type="range" 
                          min={item.min} 
                          max={item.max} 
                          step={item.step}
                          value={customParams[item.key] || 0}
                          onChange={(e) => onParamChange(item.key, Number(e.target.value))}
                          className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer outline-none
                                     [&::-webkit-slider-thumb]:appearance-none 
                                     [&::-webkit-slider-thumb]:w-3.5 
                                     [&::-webkit-slider-thumb]:h-3.5 
                                     [&::-webkit-slider-thumb]:rounded-full 
                                     [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                                     [&::-webkit-slider-thumb]:border-2
                                     [&::-webkit-slider-thumb]:border-white
                                     [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(249,207,0,0.8)]
                                     [&::-webkit-slider-thumb]:transition-transform
                                     hover:[&::-webkit-slider-thumb]:scale-125"
                        />
                      </div>
                    </div>
                  ))}
                  {onResetParams && (
                    <button 
                      onClick={onResetParams}
                      className="text-xs text-white/50 hover:text-white transition-colors mt-2 w-full text-center"
                    >
                      恢复默认预设
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* 预计耗时放在整个模块最下面 */}
      <div className="mt-4 pt-3 border-t border-white/10">
        <InfoRow label={t.estimate} value={estimate} icon={<Clock className="w-3 h-3" />} />
      </div>"""

if old_section in t2:
    t2 = t2.replace(old_section, new_section)
    print("+ image-info-panel.tsx: 成功重排面板结构，将高级参数移至引擎下方，美化滑杆")
else:
    print("WARN: 未匹配到原面板结构代码，请手动确认")

# 2.3 移除原本在面板最底部的冗余高级参数代码块，防止出现两次
pattern_old_bottom = r"\{/\* 高级参数设置区 \*/\}\s*\{variant === 'convert' && customParams && onParamChange && \(.*?\)\}\s*</PanelShell>"
t2 = re.sub(pattern_old_bottom, "</PanelShell>", t2, flags=re.DOTALL)

p2.write_text(t2, encoding="utf-8")