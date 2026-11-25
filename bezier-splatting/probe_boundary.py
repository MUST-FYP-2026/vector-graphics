#!/usr/bin/env python3
"""诊断：Bézier Splatting 边界采样点的正确连接顺序（用于修 SVG 导出）。"""
import sys
from pathlib import Path

import numpy as np
import torch

SRC = "/root/autodl-tmp/bs_deploy/Bezier_splatting-main"
CKPT = SRC + "/checkpoints/DIV2K/GaussianImage_Cholesky_svg_10000_50000/e8_bbb/gaussian_model.pth.tar"
IMG = "/root/autodl-tmp/dataset/DIV2K/e8_bbb.png"
sys.path.insert(0, SRC)
from gaussianimage_cholesky_svg import GaussianImage_Cholesky  # noqa: E402
from PIL import Image  # noqa: E402

im = Image.open(IMG).convert("RGB")
W, H = im.size
model = GaussianImage_Cholesky(
    loss_type="L2", opt_type="adan", num_curves=512, H=H, W=W,
    BLOCK_H=16, BLOCK_W=16, device="cuda:0", lr=0.01,
    mode="closed", bezier_degree=4, num_samples=64, quantize=False,
).to("cuda:0")
ck = torch.load(CKPT, map_location="cuda:0")
st = model.state_dict()
st.update({k: v for k, v in ck.items() if k in st and v.shape == st[k].shape})
model.load_state_dict(st, strict=False)
with torch.no_grad():
    boundary, area = model.get_xyz_and_depth(factor=1, denser_sample=False)
b = boundary.detach().cpu().numpy()  # (N,2,S,2)
N, R, S, _ = b.shape
print("boundary", b.shape, "area", tuple(area.shape))


def pyr(pts):
    x, y = pts[:, 0], pts[:, 1]
    return 0.5 * (np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1)))


def stats(name, polys):
    a = np.abs(polys)
    print(f"{name}: area_px mean={a.mean():.2f} median={np.median(a):.2f} p90={np.percentile(a,90):.2f} max={a.max():.1f}")


polys = []
for i in range(N):
    pts = b[i].reshape(-1, 2).copy()
    pts = (pts + 1) / 2
    pts[:, 0] *= W
    pts[:, 1] *= H
    polys.append(pyr(pts))
stats("concat rows as-is", np.array(polys))

polys = []
for i in range(N):
    p0 = b[i, 0].copy()
    p1 = b[i, 1].copy()[::-1]
    pts = np.concatenate([p0, p1], axis=0)
    pts = (pts + 1) / 2
    pts[:, 0] *= W
    pts[:, 1] *= H
    polys.append(pyr(pts))
stats("row0 + reversed row1", np.array(polys))

bbox = []
for i in range(N):
    pts = b[i].reshape(-1, 2)
    bbox.append([(pts[:, 0].max() - pts[:, 0].min()) * W / 2, (pts[:, 1].max() - pts[:, 1].min()) * H / 2])
bbox = np.array(bbox)
print("bbox px median w/h:", np.median(bbox[:, 0]), np.median(bbox[:, 1]))

# 检查两行端点是否重合（闭合条件）
d_end = np.linalg.norm(b[:, 0, -1] - b[:, 1, -1], axis=-1) * np.array([W, H]) / 2
d_start = np.linalg.norm(b[:, 0, 0] - b[:, 1, 0], axis=-1) * np.array([W, H]) / 2
print("row0 end vs row1 end dist median:", float(np.median(d_end)), "row0 start vs row1 start:", float(np.median(d_start)))
print("b[0,0,:3]=", b[0, 0, :3], "\nb[0,1,:3]=", b[0, 1, :3])
