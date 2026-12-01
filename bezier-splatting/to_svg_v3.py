#!/usr/bin/env python3
"""Bézier Splatting → SVG 导出 v3（支持描边宽度/填充变体，用于筛选最接近泼溅渲染的 SVG 表示）。

模型 closed 模式下一条曲线 = 两段 degree=4 Bézier 构成的闭合细环，边界上采样 128 点；
渲染时边界高斯 + 区域扫描线高斯共同形成"粗笔触"效果。纯填充多边形只能得到细环，
所以这里同时输出「填充 + 描边」变体，描边宽度扫描若干档，用 PSNR 选最优。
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
    p.add_argument("--stroke_widths", default="6,8,10,12")
    p.add_argument("--fills", default="0,1")
    p.add_argument("--prefix", default="")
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
        boundary, _area = model.get_xyz_and_depth(factor=1, denser_sample=False)
        pts = boundary.reshape(boundary.shape[0], -1, 2).detach().cpu().numpy()
        pts = (pts + 1.0) / 2.0
        pts[..., 0] *= W
        pts[..., 1] *= H
        colors = torch.sigmoid(model._features_dc.detach().cpu()).numpy()
        opac = torch.sigmoid(model._opacity.detach().cpu()).numpy()
        if opac.ndim == 2 and opac.shape[1] > 1:
            opac = opac.mean(axis=1)
        else:
            opac = opac.reshape(-1)

    areas = np.array([poly_area(pts[i]) for i in range(pts.shape[0])])
    order = np.argsort(-areas)
    ds = ["M " + " L ".join(f"{x:.2f} {y:.2f}" for x, y in pts[i]) + " Z" for i in order]

    args.out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"{args.prefix}{args.checkpoint.parent.name or 'out'}"
    widths = [float(x) for x in args.stroke_widths.split(",") if x.strip()]
    fills = [f.strip() for f in args.fills.split(",")]
    written = []
    for sw in widths:
        for fill in fills:
            body = []
            for k, idx in enumerate(order):
                r, g, b = (np.clip(colors[idx], 0, 1) * 255 + 0.5).astype(int)
                alpha = float(np.clip(opac[idx], 0.0, 1.0))
                fill_attr = f'fill="#{r:02x}{g:02x}{b:02x}" fill-opacity="{alpha:.2f}"' if fill == "1" else 'fill="none"'
                body.append(
                    f'<path d="{ds[k]}" {fill_attr} stroke="#{r:02x}{g:02x}{b:02x}" '
                    f'stroke-opacity="{alpha:.2f}" stroke-width="{sw:.1f}" '
                    f'stroke-linejoin="round" stroke-linecap="round"/>')
            svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
                   f'viewBox="0 0 {W} {H}">\n' + "\n".join(body) + "\n</svg>\n")
            out = args.out_dir / f"{stem}_sw{sw:.0f}_f{fill}.svg"
            out.write_text(svg, encoding="utf-8")
            written.append((str(out), round(out.stat().st_size / 1024)))
    print(f"boundary shape: {tuple(boundary.shape)}; curves={pts.shape[0]}; points/curve={pts.shape[1]}", flush=True)
    for p, kb in written:
        print(f"  {p} ({kb} KB)", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
