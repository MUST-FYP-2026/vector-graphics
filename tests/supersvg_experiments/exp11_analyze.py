#!/usr/bin/env python3
"""Analyze E11 sweep results: PSNR, runtime, color-region statistics."""
from __future__ import annotations

import csv
import json
import statistics
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

BASE = Path(__file__).resolve().parent
OUT_DIR = BASE / "out_exp11"
RESULTS = OUT_DIR / "exp11_results.jsonl"
FAIR_METRICS = BASE / "fair_metrics.js"
RENDER_PNG = BASE / "render_png.js"
METRICS_CSV = OUT_DIR / "exp11_metrics.csv"
SUMMARY_JSON = OUT_DIR / "exp11_summary.json"
RENDER_DIR = OUT_DIR / "renders"


def load_rows() -> list[dict]:
    rows = []
    for line in RESULTS.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            rows.append(json.loads(line))
    return rows


def fair_metrics(ref: str, svg_paths: list[str]) -> dict[str, float]:
    cmd = ["node", str(FAIR_METRICS), ref] + svg_paths
    proc = subprocess.run(cmd, cwd=str(BASE), capture_output=True, text=True, timeout=300)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or proc.stdout.strip()[:300])
    data = json.loads(proc.stdout)
    out = {}
    for name, item in data.items():
        out[name] = float(item["psnr"])
    return out


def render_png(svg_path: Path, png_path: Path) -> None:
    proc = subprocess.run(
        ["node", str(RENDER_PNG), str(svg_path), str(png_path)],
        cwd=str(BASE),
        capture_output=True,
        text=True,
        timeout=120,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or proc.stdout.strip()[:300])


def color_components(png_path: Path, min_area: int = 20) -> tuple[int, float, int]:
    """Connected components of exact RGB colors; returns count>=min_area, median area, max area."""
    arr = np.array(Image.open(png_path).convert("RGB"))
    h, w, _ = arr.shape
    seen = np.zeros((h, w), dtype=bool)
    areas = []
    for y in range(h):
        for x in range(w):
            if seen[y, x]:
                continue
            col = arr[y, x]
            # Ignore white padding/background.
            if col[0] > 245 and col[1] > 245 and col[2] > 245:
                seen[y, x] = True
                continue
            stack = [(y, x)]
            seen[y, x] = True
            area = 0
            while stack:
                cy, cx = stack.pop()
                area += 1
                if cy > 0 and not seen[cy - 1, cx] and (arr[cy - 1, cx] == col).all():
                    seen[cy - 1, cx] = True
                    stack.append((cy - 1, cx))
                if cy + 1 < h and not seen[cy + 1, cx] and (arr[cy + 1, cx] == col).all():
                    seen[cy + 1, cx] = True
                    stack.append((cy + 1, cx))
                if cx > 0 and not seen[cy, cx - 1] and (arr[cy, cx - 1] == col).all():
                    seen[cy, cx - 1] = True
                    stack.append((cy, cx - 1))
                if cx + 1 < w and not seen[cy, cx + 1] and (arr[cy, cx + 1] == col).all():
                    seen[cy, cx + 1] = True
                    stack.append((cy, cx + 1))
            if area >= min_area:
                areas.append(area)
    if not areas:
        return 0, 0.0, 0
    return len(areas), float(statistics.median(areas)), int(max(areas))


def main() -> int:
    rows = load_rows()
    if not rows:
        raise SystemExit("no rows in exp11_results.jsonl")
    by_image: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_image[r["image"]].append(r)

    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    out_rows = []
    for image, group in sorted(by_image.items()):
        svg_by_name = {}
        for r in group:
            svg = Path(r["out"])
            if not svg.is_absolute():
                svg = BASE / svg
            svg_by_name[svg.name] = svg
        psnrs = fair_metrics(image, [str(p) for p in svg_by_name.values()])

        for r in group:
            svg = Path(r["out"])
            if not svg.is_absolute():
                svg = BASE / svg
            png = RENDER_DIR / (svg.stem + ".png")
            if not png.exists():
                render_png(svg, png)
            comp_count, median_area, max_area = color_components(png)
            out_rows.append(
                {
                    "image": Path(image).name,
                    "ratio": float(r["coarse_ratio"]),
                    "psnr": psnrs.get(svg.name),
                    "paths": r.get("paths"),
                    "bytes": r.get("bytes"),
                    "server_ms": r.get("server_elapsed_ms"),
                    "wall_s": r.get("wall_seconds"),
                    "color_components_ge20": comp_count,
                    "median_component_area": round(median_area, 1),
                    "max_component_area": max_area,
                    "svg": str(svg),
                }
            )

    ratios = sorted({r["ratio"] for r in out_rows}, reverse=True)
    baseline = {r["image"]: r["psnr"] for r in out_rows if abs(r["ratio"] - 1.0) < 1e-9}
    summary = {"ratios": {}, "images": len(by_image)}
    for ratio in ratios:
        rs = [r for r in out_rows if abs(r["ratio"] - ratio) < 1e-9]
        deltas = [r["psnr"] - baseline[r["image"]] for r in rs if r["psnr"] is not None and r["image"] in baseline]
        summary["ratios"][f"{ratio:.2f}"] = {
            "n": len(rs),
            "mean_psnr": round(statistics.mean([r["psnr"] for r in rs]), 4),
            "mean_delta_vs_baseline": round(statistics.mean(deltas), 4) if deltas else None,
            "median_delta": round(statistics.median(deltas), 4) if deltas else None,
            "wins": sum(1 for d in deltas if d > 0),
            "mean_wall_s": round(statistics.mean([r["wall_s"] for r in rs]), 2),
            "mean_components": round(statistics.mean([r["color_components_ge20"] for r in rs]), 1),
            "mean_median_area": round(statistics.mean([r["median_component_area"] for r in rs]), 1),
        }

    with METRICS_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(out_rows[0].keys()))
        writer.writeheader()
        writer.writerows(out_rows)
    SUMMARY_JSON.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
