from pathlib import Path

base = Path(r"C:\Users\z1804\Desktop\vector-graphics\backend\src\main\java\com\svgplatform\modules\admin\service")

# 1. 从 AdminPostService 里提取 CacheNames 的正确 import
p_post = base / "AdminPostService.java"
t_post = p_post.read_text(encoding="utf-8")
cache_import = ""
for line in t_post.splitlines():
    if "import" in line and "CacheNames" in line:
        cache_import = line.strip()
        break

if not cache_import:
    print("FAIL: AdminPostService 里没找到 CacheNames 的 import")
    exit(1)
print(f"找到目标 import: {cache_import}")

# 2. 补全到 AdminUserService 和 AdminCommentService
for filename in ["AdminUserService.java", "AdminCommentService.java"]:
    p = base / filename
    if not p.exists(): continue
    
    t = p.read_text(encoding="utf-8")
    if cache_import in t:
        print(f"= {filename} 已有 import，跳过")
        continue
        
    # 插在 package 声明之后（或者第一个 import 之前）
    if "import org.springframework.stereotype.Service;" in t:
        t = t.replace("import org.springframework.stereotype.Service;", f"import org.springframework.stereotype.Service;\n{cache_import}", 1)
    elif "import java.util" in t:
        t = t.replace("import java.util", f"{cache_import}\nimport java.util", 1)
    else:
        # 兜底：直接插在第一个 import 处
        t = t.replace("import ", f"{cache_import}\nimport ", 1)
        
    p.write_text(t, encoding="utf-8")
    print(f"+ {filename} 已补全 import")
