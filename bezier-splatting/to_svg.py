#!/usr/bin/env python3
"""Bézier Splatting 复现 · checkpoint 转标准 SVG 脚本（在云端 GPU 环境运行）。

论文官方 ``svg_converter.py`` 把输入图、模型权重路径写死在源码里，本脚本将其
参数化，供复现时批量转换。加载 ``gaussian_model.pth.tar`` 后，从模型参数里
取出贝塞尔控制点与颜色，按深度排序，输出标准 XML SVG。

用法示例：
    python to_svg.py \
        --src_dir /path/to/Bezier_splatting-main \
        --checkpoint /path/to/gaussian_model.pth.tar \
        --image /path/to/gt.png \
        --num_curves 512 --mode closed --bezier_degree 4 \
        --out_dir ./svg_out

注意：贝塞尔阶数 / 控制点分组与 ``mode``、``bezier_degree`` 强相关，论文源码
中 ``svg_converter.py`` 的注释（8 控制点）与实际初始化可能不一致，本脚本按
「每 3 个控制点 + 1 个终点 = 一段三次贝塞尔」的通用方式分组；若输出曲线错乱，
请据实际 ``_control_points`` 的 shape 调整 ``_pts_to_path``。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
import torch


def parse_args(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Bézier Splatting checkpoint 转 SVG")
    p.add_argument("--src_dir", required=True, type=Path,
                   help="Bezier_splatting-main 源码目录（含 gaussianimage_cholesky_svg.py）")
    p.add_argument("--checkpoint", required=True, type=Path,
                   help="gaussian_model.pth.tar 路径")
    p.add_argument("--image", required=True, type=Path,
                   help="对应的 GT 图（用于确定画布宽高）")
    p.add_argument("--num_curves", type=int, default=512)
    p.add_argument("--mode", choices=["closed", "unclosed"], default="closed")
    p.add_argument("--bezier_degree", type=int, default=4)
    p.add_argument("--num_samples", type=int, default=64)
    p.add_argument("--lr", type=float, default=0.005)
    p.add_argument("--out_dir", type=Path, default=Path("./svg_out"))
    p.add_argument("--device", default="cuda:0")
    p.add_argument("--render_png", action="store_true",
                   help="额外渲染一张光栅图便于人工比对")
    return p.parse_args(argv)


def _pts_to_path(pts: np.ndarray, closed: bool) -> str:
    """把单条曲线的控制点序列转成 SVG path 的 d 属性。

    按三次贝塞尔分组：M p0 后，每 3 个控制点 + 1 个终点构成一段 ``C``。
    ``closed`` 时最后用 ``Z`` 闭合回起点。
    """
    pts = pts.copy()
    n = len(pts)
    d = [f"M {pts[0][0]:.3f} {pts[0][1]:.3f}"]
    # 每段三次贝塞尔占用 3 个控制点（不含终点），逐段推进
    i = 1
    while i + 2 < n:
        p1, p2, p3 = pts[i], pts[i + 1], pts[i + 2]
        d.append(f"C {p1[0]:.3f} {p1[1]:.3f}, "
                 f"{p2[0]:.3f} {p2[1]:.3f}, "
                 f"{p3[0]:.3f} {p3[1]:.3f}")
        i += 3
    if closed:
        d.append("Z")
    return " ".join(d)


def write_svg(paths: list[str], fills: list[str], W: int, H: int, out: Path) -> None:
    header = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
        f'viewBox="0 0 {W} {H}">\n'
    )
    body = []
    for d, color in zip(paths, fills):
        body.append(
            f'  <path d="{d}" fill="{color}" stroke="none" '
            f'fill-opacity="1.0" />\n'
        )
    out.write_text(header + "".join(body) + "</svg>\n", encoding="utf-8")


def main(argv: list[str]) -> int:
    args = parse_args(argv)

    if not args.checkpoint.exists():
        print(f"错误：找不到 checkpoint：{args.checkpoint}")
        return 1
    if not args.image.exists():
        print(f"错误：找不到 GT 图：{args.image}")
        return 1

    sys.path.insert(0, str(args.src_dir))
    try:
        from gaussianimage_cholesky_svg import GaussianImage_Cholesky
    except Exception as e:  # noqa: BLE001
        print(f"错误：无法导入论文模型（请确认 gsplat 已安装、cwd 环境正确）：{e}")
        return 1

    from PIL import Image
    import torchvision.transforms as T

    with Image.open(args.image) as im:
        im = im.convert("RGB")
        W, H = im.size
    gt = T.ToTensor()(Image.open(args.image).convert("RGB")).unsqueeze(0)

    model = GaussianImage_Cholesky(
        loss_type="L2", opt_type="adan", num_curves=args.num_curves, H=H, W=W,
        BLOCK_H=16, BLOCK_W=16, device=args.device, lr=args.lr,
        mode=args.mode, bezier_degree=args.bezier_degree,
        num_samples=args.num_samples, quantize=False,
    ).to(args.device)

    ckpt = torch.load(args.checkpoint, map_location=args.device)
    state = model.state_dict()
    state.update({k: v for k, v in ckpt.items()
                  if k in state and v.shape == state[k].shape})
    model.load_state_dict(state, strict=False)

    # 截断到指定曲线数（checkpoint 可能保存了更多）
    keep = min(args.num_curves, model._control_points.shape[0])
    for key in ("_control_points", "_features_dc", "_cholesky",
                "_scaling", "_depth", "_opacity"):
        if hasattr(model, key):
            param = getattr(model, key)
            if isinstance(param, torch.nn.Parameter):
                setattr(model, key, torch.nn.Parameter(param[:keep]))

    if args.render_png:
        with torch.no_grad():
            render = model()["render"].squeeze(0)
        args.out_dir.mkdir(parents=True, exist_ok=True)
        T.ToPILImage()(render.cpu()).save(args.out_dir / "render.png")

    control_points = model._control_points.detach().cpu().numpy()  # (N, P, 2)
    features_dc = torch.sigmoid(model._features_dc.detach().cpu()).numpy()  # (N, 3)

    # 深度排序（面积近似），让大曲线画在下层；失败则保持原序
    order = np.arange(control_points.shape[0])
    try:
        boxes = model.compute_aabb(model.xyz.view(model.xyz.shape[0], -1, 2))
        widths = (boxes[:, 2] - boxes[:, 0]) * (model.W / model.H)
        heights = boxes[:, 3] - boxes[:, 1]
        order = torch.argsort((widths * heights).detach().cpu(),
                              descending=True).numpy()
    except Exception:  # noqa: BLE001
        pass

    control_points = control_points[order]
    features_dc = features_dc[order]

    # 坐标 [-1,1] -> [0,1] -> 像素；颜色 [0,1] -> hex
    pts_norm = (control_points + 1.0) / 2.0
    pts_norm[..., 0] *= W
    pts_norm[..., 1] *= H
    colors = np.clip(features_dc, 0.0, 1.0) * 255.0

    paths, fills = [], []
    closed = (args.mode == "closed")
    for i in range(control_points.shape[0]):
        paths.append(_pts_to_path(pts_norm[i], closed))
        r, g, b = (colors[i] + 0.5).astype(int)
        fills.append(f"#{r:02x}{g:02x}{b:02x}")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    out = args.out_dir / f"{args.checkpoint.parent.name or 'out'}.svg"
    write_svg(paths, fills, W, H, out)
    print(f"已导出 {control_points.shape[0]} 条曲线 -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
