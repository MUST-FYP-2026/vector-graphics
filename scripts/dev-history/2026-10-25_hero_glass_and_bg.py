from pathlib import Path
import re

base = Path(r"C:\Users\z1804\Desktop\vector-graphics")

# ==================== 1. 后端 DTO 扩展 ====================
p_dto = base / "backend" / "src" / "main" / "java" / "com" / "svgplatform" / "modules" / "community" / "dto" / "AnnouncementResponse.java"
t_dto = p_dto.read_text(encoding="utf-8")
if "heroBgImageUrl" not in t_dto:
    t_dto = t_dto.replace("private Double bgOpacity;", """private Double bgOpacity;
    
    // 新增：左侧欢迎卡片的背景配置
    private String heroBgColor;
    private String heroBgImageUrl;
    private Double heroBgOpacity;""")
    p_dto.write_text(t_dto, encoding="utf-8")
    print("+ 后端 AnnouncementResponse.java 字段扩展完成")

# ==================== 2. 社区页：毛玻璃 + 动态欢迎卡 ====================
p_comm = base / "frontend" / "src" / "app" / "community" / "page.tsx"
t_comm = p_comm.read_text(encoding="utf-8")

# 2.1 欢迎卡片背景动态化
old_hero = """              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1a1c20] via-[#15161a] to-black border border-white/5 p-8 md:p-10 flex-1">
                <div className="absolute top-0 right-0 w-64 h-64 bg-[#f9cf00]/10 blur-[80px] rounded-full pointer-events-none" />"""
new_hero = """              <div 
                className="relative overflow-hidden rounded-3xl border border-white/5 p-8 md:p-10 flex-1"
                style={{ backgroundColor: announcement?.heroBgColor || '#1a1c20' }}
              >
                {announcement?.heroBgImageUrl && (
                  <img
                    src={assetUrl(announcement.heroBgImageUrl) || ''}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    style={{ opacity: announcement.heroBgOpacity ?? 0.3 }}
                  />
                )}
                <div className="absolute top-0 right-0 w-64 h-64 bg-[#f9cf00]/10 blur-[80px] rounded-full pointer-events-none" />"""
if old_hero in t_comm:
    t_comm = t_comm.replace(old_hero, new_hero)
    print("+ 社区页：欢迎卡片已接入动态背景")
else:
    print("WARN: 未匹配到欢迎卡片代码")

# 2.2 三个卡片加毛玻璃（将 bg-xxx 替换为 backdrop-blur-md bg-xxx/50）
# 标签
t_comm = t_comm.replace(
    'className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-2xl bg-[#f9cf00]/8 border border-[#f9cf00]/20 hover:bg-[#f9cf00]/15 transition-all group"',
    'className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-2xl bg-[#f9cf00]/10 backdrop-blur-md border border-[#f9cf00]/20 hover:bg-[#f9cf00]/20 transition-all group shadow-lg"'
)
# 搜索
t_comm = t_comm.replace(
    'className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all group"',
    'className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 hover:bg-white/10 transition-all group shadow-lg"'
)
# 公开作品
t_comm = t_comm.replace(
    'className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all group"',
    'className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 hover:bg-white/10 transition-all group shadow-lg"'
)
print("+ 社区页：下方三个卡片已添加毛玻璃特效")
p_comm.write_text(t_comm, encoding="utf-8")

# ==================== 3. 管理后台：添加欢迎卡设置 UI ====================
p_admin = base / "frontend" / "src" / "app" / "admin" / "page.tsx"
t_admin = p_admin.read_text(encoding="utf-8")

# 3.1 状态添加
if "heroCropSrc" not in t_admin:
    t_admin = t_admin.replace(
        "const [cropSrc, setCropSrc] = useState<string | null>(null);",
        "const [cropSrc, setCropSrc] = useState<string | null>(null);\n  const [heroCropSrc, setHeroCropSrc] = useState<string | null>(null);"
    )

# 3.2 找到原来公告背景图的结束位置（因为 DOM 结构一致，我们可以直接在公告背景图的上方插入一块欢迎卡背景设置）
# 特征：<label className="block text-xs text-[#f2f2f2]/60 mb-2">背景图</label>
insert_anchor = """            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">背景图</label>"""

hero_ui = """            <div className="pt-4 border-t border-white/10 mt-4">
              <h4 className="text-sm font-medium text-[#f9cf00] mb-3">左侧欢迎卡片设置</h4>
            </div>
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">欢迎卡背景色</label>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded border border-white/20" style={{ backgroundColor: data.heroBgColor || '#1a1c20' }} />
                <input
                  type="text"
                  value={data.heroBgColor || ''}
                  onChange={(e) => setData({ ...data, heroBgColor: e.target.value })}
                  placeholder="#1a1c20"
                  className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-[#f9cf00] transition-colors font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">欢迎卡背景图</label>
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#f9cf00]/50 cursor-pointer transition-colors text-sm text-white/80">
                  <ImageIcon className="w-4 h-4" />
                  {data.heroBgImageUrl ? '更换背景图' : '选择背景图'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => setHeroCropSrc(reader.result as string);
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                {data.heroBgImageUrl && (
                  <button onClick={() => setData({ ...data, heroBgImageUrl: null })}
                    className="px-3 py-1.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                    移除
                  </button>
                )}
              </div>
            </div>
            
          {data.heroBgImageUrl && (
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">
                欢迎卡图片透明度（{(data.heroBgOpacity ?? 0.3).toFixed(2)}）
              </label>
              <div className="relative flex items-center w-full h-4">
                <input
                  type="range"
                  min={0.05} max={1} step={0.05}
                  value={data.heroBgOpacity ?? 0.3}
                  onChange={(e) => setData({ ...data, heroBgOpacity: Number(e.target.value) })}
                  className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer outline-none
                             [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:bg-transparent
                             [&::-webkit-slider-thumb]:appearance-none 
                             [&::-webkit-slider-thumb]:w-4 
                             [&::-webkit-slider-thumb]:h-4 
                             [&::-webkit-slider-thumb]:rounded-full 
                             [&::-webkit-slider-thumb]:bg-[#f9cf00] 
                             [&::-webkit-slider-thumb]:shadow-[0_0_10px_rgba(249,207,0,0.8)]
                             [&::-webkit-slider-thumb]:-mt-1.5
                             [&::-webkit-slider-thumb]:transition-transform
                             hover:[&::-webkit-slider-thumb]:scale-125"
                />
              </div>
            </div>
          )}

          {/* 下面原本是右侧公告卡设置 */}
            <div className="pt-4 border-t border-white/10 mt-4">
              <h4 className="text-sm font-medium text-[#f9cf00] mb-3">右侧公告卡片设置</h4>
            </div>
            <div>
              <label className="block text-xs text-[#f2f2f2]/60 mb-2">背景图</label>"""

if insert_anchor in t_admin:
    # 只替换第一次出现的位置
    t_admin = t_admin.replace(insert_anchor, hero_ui, 1)
    print("+ 管理后台：已成功添加“欢迎卡背景”设置面板")
else:
    print("WARN: 未找到插入锚点，请检查页面结构")

# 3.3 在底部渲染裁剪组件（因为状态增加了）
old_crop_render = """      {cropSrc && (
        <ImageCropper"""
new_crop_render = """      {heroCropSrc && (
        <ImageCropper
          src={heroCropSrc}
          onCancel={() => setHeroCropSrc(null)}
          onConfirm={async (base64) => {
            try {
              const r = await adminUploadAnnouncementImage(base64);
              setData({ ...data, heroBgImageUrl: r.url });
              setHeroCropSrc(null);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : '上传失败');
            }
          }}
        />
      )}

      {cropSrc && (
        <ImageCropper"""
if old_crop_render in t_admin and "heroCropSrc &&" not in t_admin:
    t_admin = t_admin.replace(old_crop_render, new_crop_render, 1)
    print("+ 管理后台：成功挂载了欢迎卡裁剪上传逻辑")

p_admin.write_text(t_admin, encoding="utf-8")