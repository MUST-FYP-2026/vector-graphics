#!/usr/bin/env python3
"""实验10b：限制分配比例的动态分配（每块 0.5×~1.5× 平均）。

复用 exp10 的分块/合并/评测函数；只跑 clipped 一组，结果写 exp10b_results.jsonl。
"""
import json
import os
import sys

import numpy as np
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE)
import exp10_adaptive as E  # noqa: E402

RESULTS_B = os.path.join(BASE, "exp10b_results.jsonl")
LO, HI = 0.5, 1.5


def allocate_clipped(metrics, total: int, gamma: float = 1.0, lo: float = LO, hi: float = HI):
    edges = np.array([m[0] for m in metrics], dtype=np.float64)
    colors = np.array([m[1] for m in metrics], dtype=np.float64)

    def norm(a):
        a0, a1 = a.min(), a.max()
        return (a - a0) / (a1 - a0) if a1 > a0 else np.zeros_like(a)

    score = E.W_EDGE * norm(edges) + E.W_COLOR * norm(colors) + 1e-3
    w = score ** gamma
    paths = total * w / w.sum()
    base = total / len(metrics)
    for _ in range(3):
        paths = np.clip(paths, lo * base, hi * base)
        paths = total * paths / paths.sum()
    return [int(round(p)) for p in paths]


def load_done():
    done = set()
    if os.path.exists(RESULTS_B):
        for line in open(RESULTS_B, encoding="utf-8"):
            try:
                r = json.loads(line)
                if "psnr" in r:
                    done.add((r["dataset"], r["image"]))
            except Exception:
                pass
    return done


def main():
    images = E.build_images(20)
    done = load_done()
    print(f"total={len(images)}, done={len(done)}", flush=True)
    for dataset, image, ref in images:
        if (dataset, image) in done:
            continue
        tag = f"{dataset}_{os.path.splitext(image)[0]}"
        try:
            img = Image.open(ref).convert("RGB")
            W, H = img.size
            comp = [E.tile_complexity(img, c) for c in E.cells(img, E.GRID)]
            paths = allocate_clipped(comp, E.TOTAL_BUDGET)
            print(f"=== {dataset}/{image} paths={paths}", flush=True)
            r = E.run_tiled(ref, img, paths, tag, "clipped")
            r.update(dataset=dataset, image=image, ref=ref, width=W, height=H,
                     total_budget=E.TOTAL_BUDGET, grid=E.GRID, halo=E.HALO,
                     adaptive_paths=paths,
                     complexity=[[round(e, 4), round(c, 4)] for e, c in comp])
            mt = E.metrics(ref, r["out"])
            r.update(mt)
            with open(RESULTS_B, "a", encoding="utf-8") as f:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
            print(f"  -> clipped psnr={r.get('psnr')} mse={r.get('mse')}", flush=True)
        except Exception as e:
            print(f"  !! {dataset}/{image} failed: {type(e).__name__}: {e}", flush=True)
            continue
    print("=== done ===", flush=True)


if __name__ == "__main__":
    main()
