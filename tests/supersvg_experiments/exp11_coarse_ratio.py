#!/usr/bin/env python3
"""E11: sweep the coarse/refine path-budget split.

This script only calls the local SuperSVG service (default :8002); it does not
modify or upload anything to the cloud. Run it after syncing the service code to
the cloud machine and starting the SSH tunnel.

Example:
    python exp11_coarse_ratio.py \
      --images ../../test_image \
      --path-num 2000 \
      --ratios 1.0,0.85,0.70,0.55 \
      --out-dir out_exp11
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))
from run_experiments import call_supersvg, save_svg  # noqa: E402


def collect_images(value: str) -> list[str]:
    p = Path(value)
    if p.is_file():
        return [str(p)]
    if p.is_dir():
        files: list[str] = []
        for ext in ("*.png", "*.jpg", "*.jpeg", "*.webp", "*.bmp"):
            files.extend(glob.glob(str(p / ext)))
        return sorted(files)
    raise FileNotFoundError(value)


def parse_ratios(value: str) -> list[float]:
    ratios = [float(x.strip()) for x in value.split(",") if x.strip()]
    bad = [r for r in ratios if not 0.0 < r <= 1.0]
    if bad:
        raise ValueError(f"coarse_ratio must be in (0, 1], got {bad}")
    return ratios


def main() -> int:
    ap = argparse.ArgumentParser(description="E11 coarse/refine budget sweep")
    ap.add_argument("--images", required=True, help="image file or directory")
    ap.add_argument("--path-num", type=int, default=2000)
    ap.add_argument("--ratios", default="1.0,0.55,0.45,0.35")
    ap.add_argument("--optimize-iter", type=int, default=0)
    ap.add_argument("--limit", type=int, default=0, help="0 means all images")
    ap.add_argument("--out-dir", default="out_exp11")
    ap.add_argument("--timeout", type=int, default=3600)
    args = ap.parse_args()

    images = collect_images(args.images)
    if args.limit > 0:
        images = images[: args.limit]
    if not images:
        raise RuntimeError("no input images found")

    ratios = parse_ratios(args.ratios)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    results_path = out_dir / "exp11_results.jsonl"

    print(f"images={len(images)} ratios={ratios} path_num={args.path_num}")
    for image in images:
        stem = Path(image).stem
        for ratio in ratios:
            print(f"[{stem}] coarse_ratio={ratio} ...", flush=True)
            r = call_supersvg(
                image,
                args.path_num,
                tile=1,
                optimize_iter=args.optimize_iter,
                coarse_ratio=ratio,
                timeout=args.timeout,
            )
            out_svg = out_dir / f"{stem}_a{ratio:.2f}.svg"
            save_svg(r["svg"], str(out_svg))
            row = {
                "exp": "E11",
                "image": os.path.abspath(image),
                "path_num": args.path_num,
                "coarse_ratio": ratio,
                "optimize_iter": args.optimize_iter,
                "paths": r["paths"],
                "bytes": r["bytes"],
                "server_elapsed_ms": r["server_elapsed_ms"],
                "wall_seconds": r["wall_seconds"],
                "out": str(out_svg),
            }
            with results_path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
            print(
                f"  -> paths={r['paths']} bytes={r['bytes']} "
                f"server_ms={r['server_elapsed_ms']} wall_s={r['wall_seconds']}",
                flush=True,
            )

    print(f"done -> {results_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
