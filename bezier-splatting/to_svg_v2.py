#!/usr/bin/env python3
"""Bézier Splatting → SVG 导出 v2（按论文模型真实几何采样，修复 v1 的曲线分组错误）。

背景：模型 closed 模式下一条曲线是 **两段 degree=4 Bézier** 组成的闭合边界，
实际渲染时沿边界采样（num_samples=64×2）并在曲线内部再采样面积点做高斯泼溅；
渲染图 = 边界高斯带 + 内部高斯覆盖。
v1（官方 svg_converter 思路）把 10 个控制点当 3 段三次贝塞尔，形状完全错乱（PSNR≈13.7）。

v2 做法：
1) 直接调用模型自身的采样 `model.get_xyz_and_depth()`，拿到边界采样点（像素级正确）；
2) 用边界采样点连成闭合多边形 `<path d="M...L...Z">`，fill=曲线颜色；
3) 按多边形面积从大到小排序（大的画底层）；
4) 可选 `--fill-opacity` 用平均不透明度。
输出：<out_dir>/<name>_v2.svg
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
import torch


def parse_args(argv):
    p = argparse.ArgumentParser()
    p.add_argument("--src_dir", required=True, type=Path)
    p.add_argument("--checkpoint", required=True, type=Path)
    p.add_argument("--image", required=True, type=Path)
    p.add_argument("--num_curves", type=int, default=512)
    p.add_argument("--mode", default="closed")
    p.add_argument("--bezier_degree", type=int, default=4)
    p.add_argument("--num_samples", type=int, default=64)
    p.add_argument("--out_dir", type=Path, required=True)
    p.add_argument("--device", default="cuda:0")
    return p.parse_args(argv)


def poly_area(pts: np.ndarray) -> float:
    x, y = pts[:, 0], pts[:, 1]
    return float(abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2.0)


def main(argv) -> int:
    args = parse_args(argv)
    sys.path.insert(0, str(args.src_dir))
    from gaussianimage_cholesky_svg import GaussianImage_Cholesky
    from PIL import Image

    with Image.open(args.image) as im:
        im = im.convert("RGB")
        W, H = im.size

    model = GaussianImage_Cholesky(
        loss_type="L2", opt_type="adan", num_curves=args.num_curves, H=H, W=W,
        BLOCK_H=16, BLOCK_W=16, device=args.device, lr=0.01,
        mode=args.mode, bezier_degree=args.bezier_degree,
        num_samples=args.num_samples, quantize=False,
    ).to(args.device)

    ckpt = torch.load(args.checkpoint, map_location=args.device)
    state = model.state_dict()
    state.update({k: v for k, v in ckpt.items() if k in state and v.shape == state[k].shape})
    model.load_state_dict(state, strict=False)

    keep = min(args.num_curves, model._control_points.shape[0])
    for key in ("_control_points", "_features_dc", "_cholesky", "_scaling", "_depth", "_opacity"):
        if hasattr(model, key):
            param = getattr(model, key)
            if isinstance(param, torch.nn.Parameter):
                setattr(model, key, torch.nn.Parameter(param[:keep]))

    with torch.no_grad():
        boundary, area = model.get_xyz_and_depth(factor=1, denser_sample=False)
        print("boundary shape:", tuple(boundary.shape), "area shape:", tuple(area.shape), flush=True)

        # 边界点：第一维是曲线，其余展平为点序列
        pts = boundary.reshape(boundary.shape[0], -1, 2).detach().cpu().numpy()
        # 归一化 [-1,1] -> 像素
        pts = (pts + 1.0) / 2.0
        pts[..., 0] *= W
        pts[..., 1] *= H

        colors = torch.sigmoid(model._features_dc.detach().cpu()).numpy()
        opac = torch.sigmoid(model._opacity.detach().cpu()).numpy()
        if opac.ndim == 2 and opac.shape[1] > 1:
            opac = opac.mean(axis=1)
        else:
            opac = opac.reshape(-1)

    # 按多边形面积从大到小排序（大的在底层）
    areas = np.array([poly_area(pts[i]) for i in range(pts.shape[0])])
    order = np.argsort(-areas)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    out = args.out_dir / f"{args.checkpoint.parent.name or 'out'}_v2.svg"
    body = []
    for idx in order:
        p = pts[idx]
        d = "M " + " L ".join(f"{x:.2f} {y:.2f}" for x, y in p) + " Z"
        r, g, b = (np.clip(colors[idx], 0, 1) * 255 + 0.5).astype(int)
        alpha = float(np.clip(opac[idx], 0.0, 1.0))
        body.append(f'<path d="{d}" fill="#{r:02x}{g:02x}{b:02x}" fill-opacity="{alpha:.2f}" stroke="none"/>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">\n'
           + "\n".join(body) + "\n</svg>\n")
    out.write_text(svg, encoding="utf-8")
    print(f"已导出 {pts.shape[0]} 条曲线（{pts.shape[1]} 点/条）-> {out} ({out.stat().st_size/1024:.0f} KB)", flush=True)
    print(f"area sample count = {area.numel()}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
