from pathlib import Path

p = Path(r"C:\Users\z1804\Desktop\vector-graphics\vectorizer\app\api\routes.py")
text = p.read_text(encoding="utf-8")

# 在解析 params 的地方加打印
old_code = """    try:
        raw = json.loads(params) if params else {}
        p = VectorizeParams(**raw)"""

new_code = """    try:
        raw = json.loads(params) if params else {}
        print(f"[Vectorizer] 收到前端传来的参数: {params}", flush=True)
        p = VectorizeParams(**raw)
        print(f"[Vectorizer] 解析后: use_preprocess={p.use_preprocess}", flush=True)"""

if old_code in text:
    text = text.replace(old_code, new_code)
    p.write_text(text, encoding="utf-8")
    print("OK: Python 路由日志已加入")
else:
    print("WARN: 未找到目标代码，请检查")