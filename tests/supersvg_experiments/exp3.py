#!/usr/bin/env python3
"""实验3：公平对比 VTracer vs SuperSVG。

- VTracer：扫 color_precision=4..8，产生不同路径数（间接控制路径预算）。
- SuperSVG：显式 path_num=500/1000/2000/5000。
统一栅格化到原图尺寸计算 MSE/PSNR，得到「路径数—质量」数据点。
"""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run_experiments import call_vtracer, call_supersvg, save_svg, BASE

NODE = "node"
IMG = r"c:\Users\28764\Desktop\source\FYP\vector-graphics\test_image\bbb235ca405cdedfee87459117a38e19.jpg"


def metrics(svg_path: str) -> dict:
    m = subprocess.run([NODE, os.path.join(BASE, "metrics.js"), IMG, svg_path],
                       capture_output=True, text=True, timeout=180)
    return json.loads(m.stdout.strip()) if m.returncode == 0 else {"error": m.stderr.strip()[:300]}


def main() -> None:
    results = []

    # VTracer：扫 color_precision
    for cp in [4, 5, 6, 7, 8]:
        out = os.path.join(BASE, f"exp3_vtracer_cp{cp}.svg")
        print(f"=== VTracer color_precision={cp} 开始 {time.strftime('%H:%M:%S')} ===", flush=True)
        r = call_vtracer(IMG, {"color_precision": cp})
        save_svg(r["svg"], out)
        mt = metrics(out)
        entry = {"engine": "vtracer", "color_precision": cp,
                 "paths": r["paths"], "bytes": r["bytes"],
                 "wall_seconds": r["wall_seconds"], **mt}
        results.append(entry)
        print(json.dumps(entry, ensure_ascii=False), flush=True)

    # SuperSVG：显式 path_num
    for pn in [500, 1000, 2000, 5000]:
        out = os.path.join(BASE, f"exp3_supersvg_p{pn}.svg")
        print(f"=== SuperSVG path_num={pn} 开始 {time.strftime('%H:%M:%S')} ===", flush=True)
        r = call_supersvg(IMG, pn, tile=1)
        save_svg(r["svg"], out)
        mt = metrics(out)
        entry = {"engine": "supersvg", "path_num": pn,
                 "paths": r["paths"], "bytes": r["bytes"],
                 "wall_seconds": r["wall_seconds"], **mt}
        results.append(entry)
        print(json.dumps(entry, ensure_ascii=False), flush=True)

    with open(os.path.join(BASE, "exp3_results.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print("=== 实验3 完成 ===", flush=True)


if __name__ == "__main__":
    main()
