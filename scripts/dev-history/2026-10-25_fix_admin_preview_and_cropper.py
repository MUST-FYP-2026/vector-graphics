from pathlib import Path
import re

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src\app\admin\page.tsx")
text = p.read_text(encoding="utf-8")

# ==================== 1. 修复 heroCropSrc 的裁剪组件 ====================
old_cropper = """      {heroCropSrc && (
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
      )}"""

new_cropper = """      {heroCropSrc && (
        <ImageCropper
          imageSrc={heroCropSrc}
          aspect={4 / 3}
          onCancel={() => setHeroCropSrc(null)}
          onComplete={async (blob) => {
            setHeroCropSrc(null);
            try {
              const f = new File([blob], 'hero.jpg', { type: 'image/jpeg' });
              const r = await adminUploadAnnouncementImage(f);
              setData({ ...data, heroBgImageUrl: r.url });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : '上传失败');
            }
          }}
        />
      )}"""

if old_cropper in text:
    text = text.replace(old_cropper, new_cropper)
    print("+ 已修复欢迎栏裁剪黑屏问题")
else:
    print("WARN: 未匹配到 heroCropSrc 组件")

# ==================== 2. 重写实时预览区域 ====================
# 找到预览区代码块
old_preview_pattern = r"<h3 className=\"text-base font-medium mb-4\">实时预览</h3>.*?<\/div>\s*<\/div>\s*\{\/\* 保存按钮 \*\/\}"

new_preview = """<h3 className="text-base font-medium mb-4">实时预览</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 左侧：欢迎卡片预览 */}
          <div 
            className="relative overflow-hidden rounded-3xl border border-white/5 p-8 md:p-10"
            style={{ backgroundColor: data.heroBgColor || '#1a1c20' }}
          >
            {data.heroBgImageUrl && (
              <img
                src={assetUrl(data.heroBgImageUrl) || ''}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                style={{ opacity: data.heroBgOpacity ?? 0.3 }}
              />
            )}
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#f9cf00]/10 blur-[80px] rounded-full pointer-events-none" />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f9cf00]/10 border border-[#f9cf00]/20 text-[#f9cf00] text-xs mb-5">
                <Sparkles className="w-3 h-3" />
                欢迎来到 Vector Graphics
              </span>
              <h1 className="text-3xl md:text-4xl font-bold leading-tight mb-4">
                一站式 <span className="text-[#f9cf00]">SVG 矢量</span> 创作社区！
              </h1>
              <p className="text-[#f2f2f2]/60 mb-7 max-w-md">
                免费、高质量的图片转 SVG 平台
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f9cf00] text-black font-medium text-sm">
                  <Plus className="w-4 h-4" />
                  发布作品
                </div>
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70">
                  <Dices className="w-4 h-4" />
                </div>
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70">
                  <Flame className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {/* 右侧：公告卡片预览 */}
          <div
            className="relative overflow-hidden rounded-3xl border border-white/10 p-8 md:p-10 backdrop-blur-xl"
            style={{ backgroundColor: data.bgColor, color: data.textColor }}
          >
            {data.bgImageUrl && (
              <img
                src={assetUrl(data.bgImageUrl) || ''}
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
                style={{ opacity: data.bgOpacity ?? 0.3 }}
              />
            )}
            <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_top_right,rgba(249,207,0,0.15),transparent_60%)] pointer-events-none" />
            <div className="relative h-full flex flex-col justify-end min-h-[200px]">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                公告
              </div>
              <h2 className="text-xl md:text-2xl font-semibold mb-2">
                {data.title || '公告标题'}
              </h2>
              <p className="text-sm leading-relaxed opacity-80 whitespace-pre-wrap">
                {data.content || '公告内容'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 保存按钮 */}"""

if re.search(old_preview_pattern, text, flags=re.DOTALL):
    text = re.sub(old_preview_pattern, new_preview, text, flags=re.DOTALL)
    print("+ 已重写实时预览区，改为左右双栏完美复刻")
else:
    print("WARN: 未匹配到实时预览区，请检查 <h3 className=\"text-base font-medium mb-4\">实时预览</h3>")

# ==================== 3. 确保引入了需要的图标 ====================
# 检查顶部是否引入了 Sparkles, Plus, Dices, Flame
for icon in ["Sparkles", "Plus", "Dices", "Flame"]:
    if f"{icon}" not in text.split("} from 'lucide-react'")[0]:
        # 简单粗暴，直接在最前面补上 import（为了保险，用全名）
        text = text.replace("import ", f"import {{ {icon} }} from 'lucide-react';\nimport ", 1)
        print(f"+ 补充引入了图标 {icon}")

p.write_text(text, encoding="utf-8")