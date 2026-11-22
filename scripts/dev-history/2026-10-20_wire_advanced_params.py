import re
from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\(main)\tools\image-to-svg\page.tsx")
text = p.read_text(encoding="utf-8")

# 1. 增加 customParams 状态
if "const [customParams, setCustomParams] = useState" not in text:
    text = text.replace(
        "const [mode, setMode] = useState<ModeKey>('standard');",
        "const [mode, setMode] = useState<ModeKey>('standard');\n  const [customParams, setCustomParams] = useState<Record<string, number>>({ ...MODES['standard'].params });\n  const [isCustomMode, setIsCustomMode] = useState(false);"
    )

# 2. 修改 handleConvert，使用 customParams 发送
old_params = "params: JSON.stringify(MODES[mode].params),"
new_params = "params: JSON.stringify(isCustomMode ? customParams : MODES[mode].params),"
if old_params in text:
    text = text.replace(old_params, new_params)
    print("+ page.tsx: 使用 customParams 发送请求")
else:
    # 兼容超分等特殊写法
    if "params: JSON.stringify(MODES[mode].params)" in text:
        text = text.replace("params: JSON.stringify(MODES[mode].params)", "params: JSON.stringify(isCustomMode ? customParams : MODES[mode].params)")
        print("+ page.tsx: 使用 customParams 发送请求 (兼容模式)")

# 3. 传入 ImageInfoPanel
old_panel = """                params={engine === 'supersvg' ? { path_num: SUPERSVG_MODES[svgMode].path_num } : MODES[mode].params}
              />"""
new_panel = """                params={engine === 'supersvg' ? { path_num: SUPERSVG_MODES[svgMode].path_num } : undefined}
                customParams={engine === 'vtracer' ? customParams : undefined}
                onParamChange={(k, v) => {
                  setCustomParams(prev => ({ ...prev, [k]: v }));
                  setIsCustomMode(true);
                }}
                onResetParams={() => {
                  setCustomParams({ ...MODES[mode].params });
                  setIsCustomMode(false);
                }}
              />"""
if old_panel in text:
    text = text.replace(old_panel, new_panel)
    print("+ page.tsx: 接入 ImageInfoPanel 回调")

# 4. 当点击预设模式时，重置参数为预设
old_mode_select = "<ModeSelector value={mode} onChange={setMode} />"
new_mode_select = """<ModeSelector 
                          value={mode} 
                          onChange={(v) => {
                            setMode(v);
                            setCustomParams({ ...MODES[v].params });
                            setIsCustomMode(false);
                          }} 
                        />"""
if old_mode_select in text:
    text = text.replace(old_mode_select, new_mode_select)
    print("+ page.tsx: 点击预设自动重置滑杆数值")

p.write_text(text, encoding="utf-8")