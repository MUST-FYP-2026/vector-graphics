#!/usr/bin/env python3
"""实验1：分块增强 tile=1 vs tile=2（固定总路径数，两档 path_num）。"""
import json
import os
import subprocess
import time

PY = r"c:\Users\28764\Desktop\source\FYP\vector-graphics\vectorizer\.venv\Scripts\python.exe"
BASE = r"c:\Users\28764\Desktop\source\FYP\vector-graphics\tests\supersvg_experiments"
NODE = "node"
IMG = r"c:\Users\28764\Desktop\source\FYP\vector-graphics\test_image\bbb235ca405cdedfee87459117a38e19.jpg"

RUNS = [
    ("t1_p500", 500, 1),
    ("t2_p500", 500, 2),
    ("t1_p1000", 1000, 1),
    ("t2_p1000", 1000, 2),
]


def main() -> None:
    results = []
    for name, pn, tile in RUNS:
        out = os.path.join(BASE, f"exp1_{name}.svg")
        print(f"=== {name} path_num={pn} tile={tile} 开始 {time.strftime('%H:%M:%S')} ===", flush=True)
        r = subprocess.run(
            [PY, os.path.join(BASE, "run_experiments.py"), "supersvg",
             "--image", IMG, "--path-num", str(pn), "--tile", str(tile), "--out", out],
            capture_output=True, text=True, timeout=3600,
        )
        info = json.loads(r.stdout.strip()) if r.returncode == 0 else {"error": r.stderr.strip()[:500]}

        m = subprocess.run(
            [NODE, os.path.join(BASE, "metrics.js"), IMG, out],
            capture_output=True, text=True, timeout=180,
        )
        metrics = json.loads(m.stdout.strip()) if m.returncode == 0 else {"error": m.stderr.strip()[:500]}

        entry = {"name": name, "path_num": pn, "tile": tile, **info, **metrics}
        results.append(entry)
        print(json.dumps(entry, ensure_ascii=False), flush=True)

    with open(os.path.join(BASE, "exp1_results.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print("=== 实验1 完成 ===", flush=True)


if __name__ == "__main__":
    main()
