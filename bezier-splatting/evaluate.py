#!/usr/bin/env python3
"""Bézier Splatting 复现 · 渲染结果评估脚本（PSNR / SSIM / LPIPS）。

论文官方 ``full_eval.py`` 依赖其 ``utils`` 包与 ``lpipsPyTorch``，路径也写死；
本脚本用标准库自实现 PSNR、SSIM，并可选启用 LPIPS，按「文件名」把渲染图与
GT 图配对后输出 CSV 与 JSON 汇总，方便横向对比各档参数。

用法示例：
    python evaluate.py --render_dir ./results --gt_dir /path/to/gt --out metrics.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

IMG_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".gif"}


def parse_args(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Bézier Splatting 评估")
    p.add_argument("--render_dir", required=True, type=Path,
                   help="渲染图目录（与 GT 同名的 png）")
    p.add_argument("--gt_dir", required=True, type=Path,
                   help="GT 原图目录")
    p.add_argument("--out", type=Path, default=Path("./metrics.csv"),
                   help="CSV 输出路径")
    p.add_argument("--json_out", type=Path, default=Path("./metrics.json"))
    p.add_argument("--lpips", action="store_true",
                   help="启用 LPIPS（需 pip install lpips，较慢）")
    p.add_argument("--scale", action="store_true",
                   help="渲染图与 GT 尺寸不一致时缩放对齐（否则报错跳过）")
    return p.parse_args(argv)


def _read(path: Path) -> np.ndarray:
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)


def psnr(a: np.ndarray, b: np.ndarray) -> float:
    mse = float(np.mean((a - b) ** 2))
    if mse == 0:
        return float("inf")
    return 20.0 * np.log10(255.0 / np.sqrt(mse))


def ssim(a: np.ndarray, b: np.ndarray) -> float:
    from skimage.metrics import structural_similarity as _ssim
    try:  # 新版 skimage
        return float(_ssim(a, b, data_range=255.0, channel_axis=2))
    except TypeError:  # 旧版 skimage
        return float(_ssim(a, b, data_range=255.0, multichannel=True))


class Lpips:
    def __init__(self):
        import lpips  # noqa: F401
        self.fn = lpips.LPIPS(net="alex")
        self.device = "cuda" if __import__("torch").cuda.is_available() else "cpu"
        self.fn = self.fn.to(self.device)
        import torch
        self.torch = torch

    def __call__(self, a: np.ndarray, b: np.ndarray) -> float:
        t = self.torch
        ta = t.from_numpy(a).permute(2, 0, 1).unsqueeze(0).float().div(255.0).to(self.device)
        tb = t.from_numpy(b).permute(2, 0, 1).unsqueeze(0).float().div(255.0).to(self.device)
        return float(self.fn(ta, tb).item())


def main(argv: list[str]) -> int:
    args = parse_args(argv)

    if not args.render_dir.exists():
        print(f"错误：render 目录不存在：{args.render_dir}")
        return 1
    if not args.gt_dir.exists():
        print(f"错误：GT 目录不存在：{args.gt_dir}")
        return 1

    lpips_fn = Lpips() if args.lpips else None

    renders = sorted(p for p in args.render_dir.iterdir() if p.suffix.lower() in IMG_EXTS)
    rows = []
    for r in renders:
        gt = args.gt_dir / r.name
        if not gt.exists():
            print(f"跳过（无对应 GT）：{r.name}")
            continue
        try:
            a, b = _read(r), _read(gt)
            if a.shape != b.shape:
                if not args.scale:
                    print(f"跳过（尺寸不一致 {a.shape} vs {b.shape}）：{r.name}")
                    continue
                b = np.asarray(Image.fromarray(b.astype("uint8")).resize(
                    (a.shape[1], a.shape[0])), dtype=np.float32)
            row = {
                "image": r.name,
                "psnr": round(psnr(a, b), 4),
                "ssim": round(ssim(a, b), 6),
            }
            if lpips_fn is not None:
                row["lpips"] = round(lpips_fn(a, b), 6)
            rows.append(row)
            print(f"{r.name}: PSNR={row['psnr']} SSIM={row['ssim']}"
                  + (f" LPIPS={row['lpips']}" if "lpips" in row else ""))
        except Exception as e:  # noqa: BLE001
            print(f"跳过（读取出错）：{r.name} -> {e}")

    if not rows:
        print("没有可评估的配对")
        return 1

    with args.out.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    avg = {k: round(float(np.mean([r[k] for r in rows])), 4)
           for k in rows[0] if k != "image"}
    args.json_out.write_text(json.dumps(
        {"per_image": rows, "average": avg}, indent=2, ensure_ascii=False),
        encoding="utf-8")

    print(f"\n平均：{avg}")
    print(f"结果写入 {args.out} / {args.json_out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
