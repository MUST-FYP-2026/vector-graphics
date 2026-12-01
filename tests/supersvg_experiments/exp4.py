#!/usr/bin/env python3
"""实验 4：分块「每块用满预算 + overlap」对照。

对照组（总路径预算对齐）：
  D_whole_p4000      整图 path_num=4000（与分块总预算相同，段密度对齐）
  C_tile2_full_h0    2×2 分块，每块 path_num=1000，无 overlap（复现旧实现的「满预算」版）
  E_tile2_full_h16   2×2 分块，每块 1000，overlap=16px：每块向外多取 16px 上下文，
                     合并时用 clipPath 裁回自己的核心格
  F_tile2_full_h32   同上，overlap=32px

为什么这样设计：
  旧实验 tile=2 每块 250 条（path_num//4），块内超像素段数 = 250//64 = 3；
  整图 1000 是 15 段。这轮每块 1000 → 15 段，4 块共 60 段，
  与整图 4000（62 段）在「每单位面积的段数」上基本对齐，
  于是 C/D 的差异才是干净的「分辨率收益」对照；E/F 再叠加 overlap 治接缝。

输出：
  exp4/<name>.svg、exp4/exp4_results.json、exp4/tile_h*_*.png（中间图）
"""
from __future__ import annotations

import json
import os
import re
import time

from PIL import Image

from run_experiments import call_supersvg, count_paths, svg_bytes

BASE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.normpath(
    os.path.join(BASE, "..", "..", "test_image", "bbb235ca405cdedfee87459117a38e19.jpg")
)
OUT = os.path.join(BASE, "exp4")
os.makedirs(OUT, exist_ok=True)
TILE_CANVAS = 512


def cells(img: Image.Image, grid: int = 2):
    """把原图切成 grid×grid 个核心格（与 tiling.py 的 split 边界一致）。"""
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


def make_tile(img: Image.Image, core, halo: int, idx: int) -> dict:
    """核心格向外扩 halo 像素取景，等比 fit 到 512×512 白底画布。"""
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
    png = os.path.join(OUT, f"tile_h{halo}_{idx}.png")
    canvas.save(png)

    return dict(png=png, box=(x0, y0, x1, y1), core=core,
                bw=bw, bh=bh, cw=cw, ch=ch, ox=ox, oy=oy)


def svg_geom(svg: str):
    """读 SVG 的 viewBox（无则用 width/height），返回 (vw, vh)。"""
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
    """按 geometry 映射回原图坐标，并用 clipPath 裁到各自核心格（overlap 只在取景时有意义）。"""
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


def run_whole(path_num: int, out: str) -> dict:
    t0 = time.time()
    r = call_supersvg(IMG, path_num, tile=1)
    wall = time.time() - t0
    with open(out, "w", encoding="utf-8") as f:
        f.write(r["svg"])
    return dict(name=os.path.splitext(os.path.basename(out))[0], path_num=path_num,
                per_tile_path=None, tile=1, halo=0, paths=r["paths"], bytes=r["bytes"],
                server_ms=r["server_elapsed_ms"], wall_s=round(wall, 1),
                total_s=round(wall, 1), out=out)


def run_tiled(name: str, img, grid: int, per_tile_path: int, halo: int) -> dict:
    W, H = img.size
    cores = cells(img, grid)
    tiles, svgs = [], []
    server_ms, wall_s = 0, 0.0
    t_all = time.time()
    for i, core in enumerate(cores):
        t = make_tile(img, core, halo, i)
        tiles.append(t)
        t0 = time.time()
        r = call_supersvg(t["png"], per_tile_path, tile=1)
        wall_s += time.time() - t0
        server_ms += int(r["server_elapsed_ms"] or 0)
        svgs.append(r["svg"])
        print(f'  [{name}] tile{i} core={core} box={t["box"]} '
              f'paths={r["paths"]} server={r["server_elapsed_ms"]}ms', flush=True)

    merged = merge_tiles(tiles, svgs, W, H)
    out = os.path.join(OUT, f"{name}.svg")
    with open(out, "w", encoding="utf-8") as f:
        f.write(merged)
    return dict(name=name, path_num=per_tile_path * grid * grid, per_tile_path=per_tile_path,
                tile=grid, halo=halo, paths=count_paths(merged), bytes=svg_bytes(merged),
                server_ms=server_ms, wall_s=round(wall_s, 1),
                total_s=round(time.time() - t_all, 1), out=out)


def main() -> None:
    img = Image.open(IMG).convert("RGB")
    print(f"image={IMG} size={img.size}", flush=True)
    results = []
    print("=== D 整图 p4000 ===", flush=True)
    results.append(run_whole(4000, os.path.join(OUT, "D_whole_p4000.svg")))
    for name, halo in (("C_tile2_full_h0", 0), ("E_tile2_full_h16", 16), ("F_tile2_full_h32", 32)):
        print(f"=== {name} （每块 p1000, halo={halo}）===", flush=True)
        results.append(run_tiled(name, img, 2, 1000, halo))

    with open(os.path.join(OUT, "exp4_results.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(json.dumps(results, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
