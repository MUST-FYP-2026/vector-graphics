import re
from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app")

# ==================== 1. schemas.py ====================
p_schema = base / "api" / "schemas.py"
t_schema = p_schema.read_text(encoding="utf-8")
if "use_preprocess" not in t_schema:
    # 用正则找 color_precision 这一行，在其下方插入
    t_schema = re.sub(
        r"(color_precision:\s*int\s*=\s*Field\(.*?\))",
        r"\1\n    use_preprocess: bool = False",
        t_schema, count=1
    )
    p_schema.write_text(t_schema, encoding="utf-8")
    print("+ schemas.py: 成功添加 use_preprocess 字段")
else:
    print("= schemas.py: use_preprocess 已存在")

# ==================== 2. base.py ====================
p_base = base / "services" / "engines" / "base.py"
t_base = p_base.read_text(encoding="utf-8")
if "use_preprocess" not in t_base:
    t_base = t_base.replace(
        "    path_precision: int = 3",
        "    path_precision: int = 3\n    use_preprocess: bool = False"
    )
    p_base.write_text(t_base, encoding="utf-8")
    print("+ base.py: 成功添加 VectorizeOptions.use_preprocess 字段")
else:
    print("= base.py: use_preprocess 已存在")

# ==================== 3. routes.py ====================
p_routes = base / "api" / "routes.py"
t_routes = p_routes.read_text(encoding="utf-8")
if "use_preprocess=p.use_preprocess" not in t_routes:
    t_routes = t_routes.replace(
        "        path_precision=p.path_precision,",
        "        path_precision=p.path_precision,\n        use_preprocess=p.use_preprocess,"
    )
    p_routes.write_text(t_routes, encoding="utf-8")
    print("+ routes.py: 成功将 p.use_preprocess 传入 options")
else:
    print("= routes.py: 已经传入过 use_preprocess")
