#!/usr/bin/env python3
"""实验10：动态路径分配 vs 均分 vs 整图（2×2 分块）。

对照组（总预算 B=4000）：
  whole     整图 path_num=4000
  uniform   2×2 分块，每块 1000
  adaptive  2×2 分块，按块复杂度（边缘密度 + 颜色方差）分配 B

测试集：Set5 + Set14 + BSD100 子集 + 平台 test_image。
输出：每张图三组 SVG；原生渲染 PSNR；结果逐行写 exp10_results.jsonl（断点续跑）。
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import re
import subprocess
import sys
import time

import cv2
import numpy as np
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
EXP_DIR = os.path.abspath(os.path.join(BASE, "..", "supersvg_experiments"))
sys.path.insert(0, EXP_DIR)
from run_experiments import call_supersvg, count_paths, svg_bytes  # noqa: E402

OUT = os.path.join(BASE, "out")
DATASETS = os.path.join(BASE, "datasets")
RESULTS_JSONL = os.path.join(BASE, "exp10_results.jsonl")
NODE = "node"
FAIR_METRICS = os.path.join(EXP_DIR, "fair_metrics.js")

TILE_CANVAS = 512
TOTAL_BUDGET = 4000
GRID = 2
HALO = 16
MIN_PATH = 200
GAMMA = 1.0
W_EDGE = 0.6
W_COLOR = 0.4

os.makedirs(OUT, exist_ok=True)


# ---------- 分块与合并（复用 exp4 的逻辑） ----------
def cells(img: Image.Image, grid: int = 2):
    W, H = img.size
    out = []
    for r in range(grid):
        for c in range(grid):
            x0 = c * W // grid
            x1 = (c + 1) * W // grid if c < grid - 1 else W
            y0 = r * H // grid
            y1 = (r + 1) * H // grid if r < grid - 1 else H
            out.append((x0, y0, x1, y1))
    return out


def make_tile(img: Image.Image, core, halo: int, idx: int, tag: str):
    W, H = img.size
    cx0, cy0, cx1, cy1 = core
    x0 = max(0, cx0 - halo)
    y0 = max(0, cy0 - halo)
    x1 = min(W, cx1 + halo)
    y1 = min(H, cy1 + halo)

    crop = img.crop((x0, y0, x1, y1))
    bw, bh = crop.size
    scale = TILE_CANVAS / max(bw, bh)
    cw = max(1, round(bw * scale))
    ch = max(1, round(bh * scale))
    resized = crop.resize((cw, ch), Image.Resampling.LANCZOS)
    ox = (TILE_CANVAS - cw) // 2
    oy = (TILE_CANVAS - ch) // 2

    canvas = Image.new("RGB", (TILE_CANVAS, TILE_CANVAS), (255, 255, 255))
    canvas.paste(resized, (ox, oy))
    png = os.path.join(OUT, f"tile_{tag}_h{halo}_{idx}.png")
    canvas.save(png)

    return dict(png=png, box=(x0, y0, x1, y1), core=core,
                bw=bw, bh=bh, cw=cw, ch=ch, ox=ox, oy=oy)


def svg_geom(svg: str):
    m = re.search(r'viewBox="([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)"', svg)
    if m:
        return float(m.group(3)), float(m.group(4))
    w = re.search(r'width="([-\d.eE+]+)"', svg)
    h = re.search(r'height="([-\d.eE+]+)"', svg)
    return (float(w.group(1)) if w else 512.0, float(h.group(1)) if h else 512.0)


def svg_inner(svg: str) -> str:
    m = re.search(r"<svg\b[^>]*>(.*)</svg>", svg, re.DOTALL)
    return m.group(1).strip() if m else svg


def merge_tiles(tiles, svgs, W: int, H: int) -> str:
    defs, groups = [], []
    for i, (t, svg) in enumerate(zip(tiles, svgs)):
        X0, Y0, X1, Y1 = t["box"]
        vw, vh = svg_geom(svg)
        kx, ky = vw / TILE_CANVAS, vh / TILE_CANVAS
        cw_out = t["cw"] * kx
        ch_out = t["ch"] * ky
        ox = t["ox"] * kx
        oy = t["oy"] * ky
        sx = t["bw"] / cw_out
        sy = t["bh"] / ch_out
        c0, c1, c2, c3 = t["core"]
        cid = f"tc{i}"
        defs.append(
            f'<clipPath id="{cid}"><rect x="{c0}" y="{c1}" '
            f'width="{c2 - c0}" height="{c3 - c1}"/></clipPath>'
        )
        tr = (
            f"translate({X0},{Y0}) scale({sx:.10g},{sy:.10g}) "
            f"translate({-ox:.10g},{-oy:.10g})"
        )
        groups.append(f'<g clip-path="url(#{cid})"><g transform="{tr}">{svg_inner(svg)}</g></g>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
        f'viewBox="0 0 {W} {H}"><defs>{"".join(defs)}</defs>{"".join(groups)}</svg>'
    )


# ---------- 复杂度与分配 ----------
def tile_complexity(img: Image.Image, core, halo: int = 0):
    """边缘密度（Sobel 均值）+ 颜色标准差均值。halo=0 只看核心格。"""
    crop = img.crop(core)
    arr = np.array(crop.convert("RGB"), dtype=np.uint8)
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY).astype(np.float32)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    edge = float(np.mean(np.sqrt(gx * gx + gy * gy)))
    color_std = float(np.mean(np.std(arr.astype(np.float32), axis=(0, 1))))
    return edge, color_std


def allocate(metrics, total: int, gamma: float = GAMMA, min_path: int = MIN_PATH):
    edges = np.array([m[0] for m in metrics], dtype=np.float64)
    colors = np.array([m[1] for m in metrics], dtype=np.float64)

    def norm(a):
        lo, hi = a.min(), a.max()
        return (a - lo) / (hi - lo) if hi > lo else np.zeros_like(a)

    score = W_EDGE * norm(edges) + W_COLOR * norm(colors) + 1e-3
    w = score ** gamma
    paths = total * w / w.sum()
    paths = np.maximum(paths, min_path)
    paths = total * paths / paths.sum()
    return [int(round(p)) for p in paths]


# ---------- 运行与评测 ----------
def run_whole(ref: str, img: Image.Image, path_num: int, tag: str):
    t0 = time.time()
    r = call_supersvg(ref, path_num, tile=1)
    out = os.path.join(OUT, f"{tag}_whole.svg")
    with open(out, "w", encoding="utf-8") as f:
        f.write(r["svg"])
    return dict(method="whole", per_tile_paths=None, paths=r["paths"], bytes=r["bytes"],
                server_ms=r["server_elapsed_ms"], wall_s=round(time.time() - t0, 1), out=out)


def run_tiled(ref: str, img: Image.Image, per_paths, tag: str, method: str):
    W, H = img.size
    cores = cells(img, GRID)
    tiles, svgs = [], []
    server_ms, t0 = 0, time.time()
    for i, core in enumerate(cores):
        t = make_tile(img, core, HALO, i, tag)
        tiles.append(t)
        r = call_supersvg(t["png"], per_paths[i], tile=1)
        server_ms += int(r["server_elapsed_ms"] or 0)
        svgs.append(r["svg"])
        print(f"  [{tag}] {method} tile{i} paths={per_paths[i]} server={r['server_elapsed_ms']}ms", flush=True)
    merged = merge_tiles(tiles, svgs, W, H)
    out = os.path.join(OUT, f"{tag}_{method}.svg")
    with open(out, "w", encoding="utf-8") as f:
        f.write(merged)
    return dict(method=method, per_tile_paths=per_paths, paths=count_paths(merged),
                bytes=svg_bytes(merged), server_ms=server_ms,
                wall_s=round(time.time() - t0, 1), out=out)


def metrics(ref: str, svg_path: str) -> dict:
    r = subprocess.run([NODE, FAIR_METRICS, ref, svg_path],
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        return {"error": (r.stderr or r.stdout).strip()[:300]}
    try:
        data = json.loads(r.stdout.strip())
        # fair_metrics.js 可能输出 {文件名: {mse, psnr}}
        if isinstance(data, dict) and "psnr" not in data:
            for v in data.values():
                if isinstance(v, dict) and "psnr" in v:
                    return v
        return data
    except Exception:
        return {"error": "parse failed: " + r.stdout[:200]}


def build_images(limit_bsd: int):
    items = []
    patterns = [
        ("set5", os.path.join(DATASETS, "set5", "Set5_HR", "*.png"), None),
        ("set14", os.path.join(DATASETS, "set14", "Set14_HR", "*.png"), None),
        ("bsd100", os.path.join(DATASETS, "bsd100", "BSD100_HR", "*.png"), limit_bsd),
    ]
    for name, pattern, limit in patterns:
        files = sorted(glob.glob(pattern))
        if limit:
            files = files[:limit]
        for f in files:
            items.append((name, os.path.basename(f), f))
    plat = os.path.join(EXP_DIR, "..", "..", "test_image")
    for ext in ("*.jpg", "*.jpeg", "*.png"):
        for f in sorted(glob.glob(os.path.join(plat, ext))):
            if os.path.basename(f) in ("simple-test.svg",):
                continue
            items.append(("platform", os.path.basename(f), f))
    return items


def load_done():
    done = set()
    if os.path.exists(RESULTS_JSONL):
        with open(RESULTS_JSONL, encoding="utf-8") as f:
            for line in f:
                try:
                    r = json.loads(line)
                    if "psnr" in r:
                        done.add((r["dataset"], r["image"], r["method"]))
                except Exception:
                    pass
    return done


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit-bsd", type=int, default=20)
    ap.add_argument("--limit-images", type=int, default=0)
    args = ap.parse_args()

    images = build_images(args.limit_bsd)
    if args.limit_images:
        images = images[:args.limit_images]
    done = load_done()
    print(f"total images={len(images)}, already done groups={len(done)}", flush=True)

    for dataset, image, ref in images:
        tag = f"{dataset}_{os.path.splitext(image)[0]}"
        need = [(m, (dataset, image, m)) for m in ("whole", "uniform", "adaptive")
                if (dataset, image, m) not in done]
        if not need:
            continue
        print(f"=== {dataset}/{image} ({len(need)} groups to run) ===", flush=True)
        try:
            img = Image.open(ref).convert("RGB")
            W, H = img.size

            cores = cells(img, GRID)
            comp = [tile_complexity(img, c) for c in cores]
            adaptive_paths = allocate(comp, TOTAL_BUDGET)
            uniform_paths = [TOTAL_BUDGET // (GRID * GRID)] * (GRID * GRID)
            print(f"  complexity(edge,color)={[(round(e,1), round(c,1)) for e, c in comp]}", flush=True)
            print(f"  adaptive paths={adaptive_paths}", flush=True)

            for method, key in need:
                if method == "whole":
                    r = run_whole(ref, img, TOTAL_BUDGET, tag)
                elif method == "uniform":
                    r = run_tiled(ref, img, uniform_paths, tag, "uniform")
                else:
                    r = run_tiled(ref, img, adaptive_paths, tag, "adaptive")
                r.update(dataset=dataset, image=image, ref=ref, width=W, height=H,
                         total_budget=TOTAL_BUDGET, grid=GRID, halo=HALO,
                         adaptive_paths=adaptive_paths, uniform_paths=uniform_paths,
                         complexity=[[round(e, 4), round(c, 4)] for e, c in comp])
                mt = metrics(ref, r["out"])
                r.update(mt)
                with open(RESULTS_JSONL, "a", encoding="utf-8") as f:
                    f.write(json.dumps(r, ensure_ascii=False) + "\n")
                print(f"  -> {method}: paths={r.get('paths')} psnr={r.get('psnr')} mse={r.get('mse')}", flush=True)
        except Exception as e:
            print(f"  !! {dataset}/{image} failed: {type(e).__name__}: {e}", flush=True)
            continue

    print("=== done ===", flush=True)


if __name__ == "__main__":
    main()
