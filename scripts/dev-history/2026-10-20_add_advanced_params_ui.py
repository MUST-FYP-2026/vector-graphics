import re
from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\components\tools\image-info-panel.tsx")
text = p.read_text(encoding="utf-8")

# 1. 导入需要的图标
if "SlidersHorizontal" not in text:
    text = text.replace("Palette", "Palette, SlidersHorizontal")

# 2. 扩展 Props 接口
old_props = """  params?: Record<string, unknown> | null;
}"""
new_props = """  params?: Record<string, unknown> | null;
  /** 自定义参数（用于高级设置） */
  customParams?: Record<string, number>;
  /** 参数改变时的回调 */
  onParamChange?: (key: string, val: number) => void;
  /** 恢复默认 */
  onResetParams?: () => void;
}"""
if old_props in text:
    text = text.replace(old_props, new_props, 1)

# 3. 解构 Props
old_destructure = """  estimate,
  params,
}: ImageInfoPanelProps) {"""
new_destructure = """  estimate,
  params,
  customParams,
  onParamChange,
  onResetParams,
}: ImageInfoPanelProps) {"""
if old_destructure in text:
    text = text.replace(old_destructure, new_destructure, 1)

# 4. 增加折叠状态
if "const [advOpen, setAdvOpen] = useState(false);" not in text:
    text = text.replace("  const [loading, setLoading] = useState(false);", 
                        "  const [loading, setLoading] = useState(false);\n  const [advOpen, setAdvOpen] = useState(false);")

# 5. 在 ImageInfoPanel 的末尾（参数列表之后）插入高级设置 UI
old_end = """      {params && Object.keys(params).length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/5">
          {Object.entries(params).map(([k, v]) => (
            <InfoRow key={k} label={paramLabel(k)} value={String(v)} />
          ))}
        </div>
      )}
    </PanelShell>
  );
}"""
new_end = """      {params && Object.keys(params).length > 0 && !customParams && (
        <div className="mt-2 pt-2 border-t border-white/5">
          {Object.entries(params).map(([k, v]) => (
            <InfoRow key={k} label={paramLabel(k)} value={String(v)} />
          ))}
        </div>
      )}

      {/* 高级参数设置区 */}
      {variant === 'convert' && customParams && onParamChange && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <button 
            onClick={() => setAdvOpen(!advOpen)}
            className="flex items-center justify-between w-full text-xs font-medium text-white/70 hover:text-white transition-colors"
          >
            <span className="flex items-center gap-1.5"><SlidersHorizontal className="w-3.5 h-3.5" /> 高级参数</span>
            <span className="text-[10px] opacity-50">{advOpen ? '收起' : '展开'}</span>
          </button>
          
          {advOpen && (
            <div className="mt-4 space-y-4">
              {[
                { key: 'color_precision', label: '颜色精度', min: 1, max: 8, step: 1 },
                { key: 'layer_difference', label: '图层差异', min: 1, max: 16, step: 1 },
                { key: 'filter_speckle', label: '噪点过滤', min: 0, max: 10, step: 1 },
                { key: 'length_threshold', label: '曲线平滑', min: 0.5, max: 10, step: 0.5 },
              ].map(item => (
                <div key={item.key}>
                  <div className="flex justify-between text-[11px] mb-1.5">
                    <span className="text-white/60">{item.label}</span>
                    <span className="text-[#f9cf00]">{customParams[item.key]}</span>
                  </div>
                  <input 
                    type="range" 
                    min={item.min} 
                    max={item.max} 
                    step={item.step}
                    value={customParams[item.key] || 0}
                    onChange={(e) => onParamChange(item.key, Number(e.target.value))}
                    className="w-full accent-[#f9cf00] h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              ))}
              {onResetParams && (
                <button 
                  onClick={onResetParams}
                  className="text-xs text-white/40 hover:text-white/80 mt-2 w-full text-center"
                >
                  恢复默认预设
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </PanelShell>
  );
}"""
if old_end in text:
    text = text.replace(old_end, new_end)
    print("+ image-info-panel.tsx: 增加了高级参数滑杆 UI")

p.write_text(text, encoding="utf-8")