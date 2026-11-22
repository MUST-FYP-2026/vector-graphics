#!/usr/bin/env python3
"""Bézier Splatting 复现 · 批量矢量化脚本（在云端 GPU 环境运行）。

封装论文官方 ``train_withsvg.py``，用子进程方式逐张调用、不修改论文源码，
输出结构与其保持一致（``output/bezier_splatting_<mode>_our_<num_curves>/...``），
同时把每张图的 ``final.png`` 汇总到指定目录，方便后续评估与转 SVG。

用法示例（在云机 bs 环境）：
    python vectorize.py \
        --src_dir /path/to/Bezier_splatting-main \
        --dataset /path/to/dataset \
        --data_name DIV2K_HR \
        --num_curves 512 --mode closed --iterations 10000

数据集目录结构需满足论文约定：
    <dataset>/<data_name>/xxx.png
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

# 论文默认配置（闭/开曲线各一套）
PRESETS = {
    "closed": {"bezier_degree": 4, "iterations": 10000, "lr": 0.01},
    "unclosed": {"bezier_degree": 3, "iterations": 15000, "lr": 0.005},
}

IMG_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".gif"}


def parse_args(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Bézier Splatting 批量矢量化")
    p.add_argument("--src_dir", required=True, type=Path,
                   help="Bezier_splatting-main 源码目录（内含 train_withsvg.py）")
    p.add_argument("--dataset", required=True, type=Path,
                   help="数据集根目录（其下为 <data_name>/ 子目录）")
    p.add_argument("--data_name", default="DIV2K_HR",
                   help="数据集名，图片位于 <dataset>/<data_name>/ 下")
    p.add_argument("--image", default=None,
                   help="只跑单张图时指定文件名（相对 <data_name>/）；缺省则跑全目录")
    p.add_argument("--num_curves", type=int, default=512, help="贝塞尔曲线数")
    p.add_argument("--mode", choices=["closed", "unclosed"], default="closed")
    p.add_argument("--bezier_degree", type=int, default=None,
                   help="贝塞尔阶数，缺省按 mode 取论文默认值")
    p.add_argument("--iterations", type=int, default=None,
                   help="训练迭代数，缺省按 mode 取论文默认值")
    p.add_argument("--lr", type=float, default=None,
                   help="学习率，缺省按 mode 取论文默认值")
    p.add_argument("--num_samples", type=int, default=64)
    p.add_argument("--python", default=sys.executable, help="Python 解释器")
    p.add_argument("--results_dir", type=Path, default=None,
                   help="可选：把每张图的 final.png 汇总拷贝到此目录")
    p.add_argument("--no_capture", action="store_true",
                   help="不捕获子进程输出，实时打印（便于排错）")
    return p.parse_args(argv)


def collect_images(data_dir: Path, only: str | None) -> list[Path]:
    if only:
        img = data_dir / only
        if not img.exists():
            raise FileNotFoundError(f"找不到图片：{img}")
        return [img]
    return sorted(p for p in data_dir.iterdir() if p.suffix.lower() in IMG_EXTS)


def run_one(args: argparse.Namespace, image: Path) -> dict:
    name = image.stem
    cmd = [
        args.python, "train_withsvg.py",
        "--data_name", args.data_name,
        "--image_name", image.name,
        "-d", str(args.dataset),
        "--model_name", "GaussianImage_Cholesky_svg",
        "--num_curves", str(args.num_curves),
        "--mode", args.mode,
        "--bezier_degree", str(args.bezier_degree),
        "--iterations", str(args.iterations),
        "--lr", str(args.lr),
        "--num_samples", str(args.num_samples),
    ]

    start = time.time()
    proc = subprocess.run(
        cmd,
        cwd=str(args.src_dir),
        capture_output=not args.no_capture,
        text=True,
    )
    elapsed = time.time() - start

    if proc.returncode != 0:
        tail = (proc.stderr or proc.stdout or "")[-2000:]
        raise RuntimeError(f"{name} 矢量化失败(exit={proc.returncode})：\n{tail}")

    # 论文写死的输出路径（相对 cwd=src_dir）
    final_png = (args.src_dir / "output"
                 / f"bezier_splatting_{args.mode}_our_{args.num_curves}"
                 / args.data_name / name / "final.png")

    if args.results_dir is not None and final_png.exists():
        dst = args.results_dir / f"{name}.png"
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(final_png, dst)

    return {
        "image": name,
        "final_png": str(final_png),
        "exists": final_png.exists(),
        "elapsed_s": round(elapsed, 2),
    }


def main(argv: list[str]) -> int:
    args = parse_args(argv)

    train = (args.src_dir / "train_withsvg.py")
    if not train.exists():
        print(f"错误：源码目录里找不到 train_withsvg.py：{train}")
        return 1

    # 按 mode 补默认值
    preset = PRESETS[args.mode]
    args.bezier_degree = args.bezier_degree or preset["bezier_degree"]
    args.iterations = args.iterations or preset["iterations"]
    args.lr = args.lr if args.lr is not None else preset["lr"]

    data_dir = args.dataset / args.data_name
    if not data_dir.exists():
        print(f"错误：数据集目录不存在：{data_dir}")
        return 1

    images = collect_images(data_dir, args.image)
    if not images:
        print(f"错误：{data_dir} 下没有图片")
        return 1

    print(f"[Bézier Splatting] 待处理 {len(images)} 张图 "
          f"(mode={args.mode}, num_curves={args.num_curves}, "
          f"degree={args.bezier_degree}, iters={args.iterations})")

    results = []
    for i, img in enumerate(images, 1):
        print(f"\n[{i}/{len(images)}] {img.name}")
        try:
            r = run_one(args, img)
            results.append(r)
            print(f"    完成：{r['final_png']} ({r['elapsed_s']}s, "
                  f"exists={r['exists']})")
        except Exception as e:
            results.append({"image": img.stem, "error": str(e)})
            print(f"    失败：{e}")

    summary_path = args.src_dir / "output" / f"vectorize_summary_{args.mode}_{args.num_curves}.json"
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    summary_path.write_text(json.dumps(results, indent=2, ensure_ascii=False),
                            encoding="utf-8")
    ok = sum(1 for r in results if r.get("exists"))
    print(f"\n完成：{ok}/{len(results)} 张成功，汇总写入 {summary_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
