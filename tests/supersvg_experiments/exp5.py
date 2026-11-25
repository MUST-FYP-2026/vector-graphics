#!/usr/bin/env python3
"""实验 5：SuperSVG 质量控制 —— optimize_iter（推理后微调）扫描。

问题：服务默认 optimize_iter=0，论文默认 100。微调到底值不值？
设计（同一张图 1059×1055，path_num=1000，tile=1）：
  E5-a  optimize_iter = 0 / 10 / 30 / 100        —— 质量-耗时曲线
  E5-b  path_num=500 + optimize_iter=100          —— 少量路径 + 多微调，能否追平 1000 路径
评测：
  1) metrics.js      —— 按 SVG 声明尺寸渲染（沿用历史口径，512 位图放大约 1059）
  2) fair_metrics.js —— 所有 SVG 按原图宽度做矢量渲染（本实验主指标）
输出：exp5/<name>.svg、exp5/exp5_results.json
"""
from __future__ import annotations

import json
import os
import subprocess
import time

from run_experiments import call_supersvg, count_paths, svg_bytes

BASE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.normpath(os.path.join(BASE, "..", "..", "test_image", "bbb235ca405cdedfee87459117a38e19.jpg"))
OUT = os.path.join(BASE, "exp5")
os.makedirs(OUT, exist_ok=True)
NODE = "node"

RUNS = [
    ("opt0_p1000", 1000, 0),
    ("opt10_p1000", 1000, 10),
    ("opt30_p1000", 1000, 30),
    ("opt100_p1000", 1000, 100),
    ("opt100_p500", 500, 100),
]


def node_json(script: str, svg_path: str) -> dict:
    r = subprocess.run([NODE, script, IMG, svg_path], capture_output=True, text=True, timeout=600)
    if r.returncode != 0:
        return {"error": (r.stderr or "").strip()[:300]}
    try:
        return json.loads(r.stdout.strip())
    except Exception:
        return {"error": "bad json: " + r.stdout[:200]}


def main() -> None:
    results = []
    for name, pn, oi in RUNS:
        out = os.path.join(OUT, f"{name}.svg")
        print(f"=== {name} path_num={pn} optimize_iter={oi} start {time.strftime('%H:%M:%S')} ===", flush=True)
        t0 = time.time()
        r = call_supersvg(IMG, pn, tile=1, optimize_iter=oi)
        wall = time.time() - t0
        with open(out, "w", encoding="utf-8") as f:
            f.write(r["svg"])
        m_declared = node_json(os.path.join(BASE, "metrics.js"), out)
        m_fair = node_json(os.path.join(BASE, "fair_metrics.js"), out)
        entry = {
            "name": name,
            "path_num": pn,
            "optimize_iter": oi,
            "tile": 1,
            "paths": r["paths"],
            "bytes": r["bytes"],
            "server_elapsed_ms": r["server_elapsed_ms"],
            "wall_seconds": round(wall, 1),
            "psnr_declared": m_declared.get("psnr"),
            "mse_declared": m_declared.get("mse"),
            "psnr_fair": m_fair.get("psnr"),
            "mse_fair": m_fair.get("mse"),
            "out": out,
        }
        results.append(entry)
        print(json.dumps(entry, ensure_ascii=False), flush=True)

    with open(os.path.join(OUT, "exp5_results.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print("=== 实验5 完成 ===", flush=True)


if __name__ == "__main__":
    main()
