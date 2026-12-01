#!/usr/bin/env python3
"""实验 8 的横向对比：在同样的 512×512 GT 上跑 VTracer / SuperSVG，与 Bézier Splatting 对照。

- 输入：exp8/gt512/*.png（3 张 512×512，与 Bézier 训练用图完全一致）
- VTracer：color_precision=4..8（本机 CPU 服务 8000）
- SuperSVG：path_num=500/1000/2000/5000（云机 GPU 服务 8002）
- 指标：exp7_metrics.js（512 输入下 declared/fair 基本一致）
输出：exp8/compare_results.json
"""
from __future__ import annotations

import json
import os
import statistics
import subprocess
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
EXP = os.path.join(BASE, "exp8")
GT = os.path.join(EXP, "gt512")
sys.path.insert(0, os.path.join(BASE, "..", "tests", "supersvg_experiments"))
from run_experiments import call_supersvg, call_vtracer, save_svg  # noqa: E402

NODE = "node"
METRICS = os.path.join(BASE, "..", "tests", "supersvg_experiments", "exp7_metrics.js")
NAMES = ["e8_bbb", "e8_lineart", "e8_warm"]
VT_CP = [4, 5, 6, 7, 8]
SS_P = [500, 1000, 2000, 5000]


def main():
    out_dir = os.path.join(EXP, "compare_svg")
    os.makedirs(out_dir, exist_ok=True)
    records = []
    for name in NAMES:
        gt = os.path.join(GT, f"{name}.png")
        pending = []
        for cp in VT_CP:
            p = os.path.join(out_dir, f"{name}_vtracer_cp{cp}.svg")
            r = call_vtracer(gt, {"color_precision": cp})
            save_svg(r["svg"], p)
            pending.append(({"image": name, "engine": "vtracer", "param": f"cp{cp}",
                             "paths": r["paths"], "bytes": r["bytes"],
                             "wall_seconds": r["wall_seconds"]}, p))
        for pn in SS_P:
            p = os.path.join(out_dir, f"{name}_supersvg_p{pn}.svg")
            r = call_supersvg(gt, pn, tile=1)
            save_svg(r["svg"], p)
            pending.append(({"image": name, "engine": "supersvg", "param": f"p{pn}",
                             "paths": r["paths"], "bytes": r["bytes"],
                             "wall_seconds": r["wall_seconds"],
                             "server_elapsed_ms": r.get("server_elapsed_ms")}, p))
        mt = subprocess.run([NODE, METRICS, gt] + [p for _, p in pending],
                            capture_output=True, text=True, timeout=1800)
        svgs = json.loads(mt.stdout)["svgs"] if mt.returncode == 0 else {}
        for entry, p in pending:
            m = svgs.get(os.path.basename(p), {})
            entry["psnr_fair"] = m.get("fair", {}).get("psnr")
            entry["psnr_declared"] = m.get("declared", {}).get("psnr")
            records.append(entry)
        print(f"[{name}] done {len(pending)} configs", flush=True)

    summary = []
    for engine, params in (("vtracer", [f"cp{c}" for c in VT_CP]),
                           ("supersvg", [f"p{p}" for p in SS_P])):
        for param in params:
            rows = [r for r in records if r["engine"] == engine and r["param"] == param
                    and r.get("psnr_fair") is not None]
            if not rows:
                continue
            summary.append({"engine": engine, "param": param, "n": len(rows),
                            "paths_mean": round(statistics.mean(r["paths"] for r in rows), 1),
                            "psnr_fair_mean": round(statistics.mean(r["psnr_fair"] for r in rows), 2),
                            "wall_mean": round(statistics.mean(r["wall_seconds"] for r in rows), 2)})
    with open(os.path.join(EXP, "compare_results.json"), "w", encoding="utf-8") as f:
        json.dump({"records": records, "summary": summary}, f, ensure_ascii=False, indent=2)
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
