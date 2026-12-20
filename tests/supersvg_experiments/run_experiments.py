#!/usr/bin/env python3
"""SuperSVG / VTracer 实验脚本。

功能：调用本机 VTracer（8000）与云机 SuperSVG（8002）服务，保存 SVG，
统计路径数、文件体积、服务端耗时与墙钟耗时，并把每次结果追加写入 JSONL。

用法：
    python run_experiments.py <command> [options]
命令：
    smoke     跑通性测试（云机 tile=1 / tile=2）
    supersvg  --image IMG --path-num N [--tile T] [--optimize-iter I] --out OUT.svg
    vtracer   --image IMG --params 'JSON' --out OUT.svg
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time

import requests

BASE = os.path.dirname(os.path.abspath(__file__))
SUPERSVG_URL = "http://localhost:8002/api/vectorize"
VTRACER_URL = "http://localhost:8000/api/vectorize"
RESULTS_JSONL = os.path.join(BASE, "results.jsonl")

# 测试图根目录
TEST_IMAGE_DIR = os.path.normpath(
    os.path.join(BASE, "..", "..", "test_image")
)


def count_paths(svg: str) -> int:
    return len(re.findall(r"<path\b", svg))


def svg_bytes(svg: str) -> int:
    return len(svg.encode("utf-8"))


def _post(url: str, filepath: str, params: dict, timeout: int) -> dict:
    import mimetypes

    filename = os.path.basename(filepath)
    mime = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    with open(filepath, "rb") as f:
        files = {"file": (filename, f, mime)}
        data = {"params": json.dumps(params)}
        t0 = time.time()
        r = requests.post(url, files=files, data=data, timeout=timeout)
        wall = time.time() - t0
    r.raise_for_status()
    j = r.json()
    if not j.get("success"):
        raise RuntimeError(f"服务返回失败：{j.get('message') or j}")
    svg = j["svg"]
    return {
        "svg": svg,
        "paths": count_paths(svg),
        "bytes": svg_bytes(svg),
        "server_elapsed_ms": j.get("elapsed_ms"),
        "wall_seconds": round(wall, 1),
    }


def call_supersvg(
    filepath: str,
    path_num: int,
    tile: int = 1,
    optimize_iter: int = 0,
    coarse_ratio: float = 1.0,
    timeout: int = 3600,
) -> dict:
    params = {
        "path_num": path_num,
        "tile": tile,
        "optimize_iter": optimize_iter,
        "coarse_ratio": coarse_ratio,
    }
    return _post(SUPERSVG_URL, filepath, params, timeout)


def call_vtracer(filepath: str, params: dict, timeout: int = 300) -> dict:
    return _post(VTRACER_URL, filepath, params, timeout)


def save_svg(svg: str, outpath: str) -> None:
    with open(outpath, "w", encoding="utf-8") as f:
        f.write(svg)


def record(entry: dict) -> None:
    with open(RESULTS_JSONL, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


def _rel_image(name: str) -> str:
    return os.path.join(TEST_IMAGE_DIR, name)


def cmd_smoke(args: argparse.Namespace) -> None:
    img = _rel_image(args.image)
    print(f"[smoke] 图={img}")
    for tile in (1, 2):
        print(f"[smoke] 云机 SuperSVG tile={tile} path_num={args.path_num} 开始 ...", flush=True)
        r = call_supersvg(img, args.path_num, tile=tile)
        out = os.path.join(BASE, f"smoke_tile{tile}.svg")
        save_svg(r["svg"], out)
        print(
            f"[smoke] tile={tile} 完成: paths={r['paths']} bytes={r['bytes']} "
            f"server_ms={r['server_elapsed_ms']} wall_s={r['wall_seconds']} -> {out}",
            flush=True,
        )
        record({"exp": "smoke", "tile": tile, "path_num": args.path_num, **{k: v for k, v in r.items() if k != "svg"}})


def cmd_supersvg(args: argparse.Namespace) -> None:
    r = call_supersvg(
        args.image,
        args.path_num,
        args.tile,
        args.optimize_iter,
        getattr(args, "coarse_ratio", 1.0),
    )
    save_svg(r["svg"], args.out)
    print(json.dumps({k: v for k, v in r.items() if k != "svg"}, ensure_ascii=False))
    record({"exp": "supersvg", "image": args.image, "path_num": args.path_num,
            "tile": args.tile, "optimize_iter": args.optimize_iter,
            "coarse_ratio": getattr(args, "coarse_ratio", 1.0),
            "out": args.out, **{k: v for k, v in r.items() if k != "svg"}})


def cmd_vtracer(args: argparse.Namespace) -> None:
    params = json.loads(args.params)
    r = call_vtracer(args.image, params)
    save_svg(r["svg"], args.out)
    print(json.dumps({k: v for k, v in r.items() if k != "svg"}, ensure_ascii=False))
    record({"exp": "vtracer", "image": args.image, "params": params, "out": args.out,
            **{k: v for k, v in r.items() if k != "svg"}})


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="SuperSVG / VTracer 实验脚本")
    sub = p.add_subparsers(dest="command", required=True)

    s = sub.add_parser("smoke", help="跑通性测试")
    s.add_argument("--image", default="IMG_4648.JPG")
    s.add_argument("--path-num", type=int, default=100)
    s.set_defaults(func=cmd_smoke)

    sv = sub.add_parser("supersvg", help="云机 SuperSVG 单次推理")
    sv.add_argument("--image", required=True)
    sv.add_argument("--path-num", type=int, required=True)
    sv.add_argument("--tile", type=int, default=1)
    sv.add_argument("--optimize-iter", type=int, default=0)
    sv.add_argument(
        "--coarse-ratio",
        type=float,
        default=1.0,
        help="coarse stage path budget fraction (0,1]; <1 reserves paths for refinement",
    )
    sv.add_argument("--out", required=True)
    sv.set_defaults(func=cmd_supersvg)

    vt = sub.add_parser("vtracer", help="本机 VTracer 单次推理")
    vt.add_argument("--image", required=True)
    vt.add_argument("--params", default="{}")
    vt.add_argument("--out", required=True)
    vt.set_defaults(func=cmd_vtracer)

    return p


def main(argv: list[str]) -> int:
    args = build_parser().parse_args(argv)
    args.func(args)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
