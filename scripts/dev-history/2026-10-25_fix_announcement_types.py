from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\frontend\src")

# 1. 补充 types/api.ts 中的 Announcement 接口
p_types = base / "types" / "api.ts"
if p_types.exists():
    t = p_types.read_text(encoding="utf-8")
    if "heroBgColor" not in t:
        # 找到 Announcement 接口并插入新字段
        t = t.replace("export interface Announcement {", """export interface Announcement {
  heroBgColor?: string | null;
  heroBgImageUrl?: string | null;
  heroBgOpacity?: number | null;""")
        p_types.write_text(t, encoding="utf-8")
        print("✅ types/api.ts: Announcement 接口已补齐 hero 相关字段")

# 2. 检查 admin/page.tsx 里 Announcement 的初始 state，避免 undefined 导致渲染报错
p_admin = base / "app" / "admin" / "page.tsx"
t_admin = p_admin.read_text(encoding="utf-8")
if "heroBgOpacity: 0.3" not in t_admin:
    # 找到初始 state 的定义位置 (通常在 747 行附近)
    import re
    # 匹配包含 bgOpacity 的初始对象
    old_state = re.search(r"(const \[data, setData\] = useState<Announcement>\(\{.*?bgOpacity: 0\.3,)", t_admin, flags=re.DOTALL)
    if old_state:
        new_state = old_state.group(1) + "\n    heroBgColor: '#1a1c20',\n    heroBgImageUrl: null,\n    heroBgOpacity: 0.3,"
        t_admin = t_admin.replace(old_state.group(1), new_state)
        p_admin.write_text(t_admin, encoding="utf-8")
        print("✅ admin/page.tsx: 初始 state 补全了默认值")
