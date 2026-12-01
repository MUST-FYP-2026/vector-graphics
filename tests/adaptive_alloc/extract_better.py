#!/usr/bin/env python3
"""提取「adaptive/clipped 优于整图」的样例到 out/better_cases/，并生成清单。"""
import collections
import json
import os
import shutil

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "out")
DST = os.path.join(OUT, "better_cases")
os.makedirs(DST, exist_ok=True)


def load(p):
    rows = []
    for line in open(p, encoding="utf-8"):
        try:
            r = json.loads(line)
            if "psnr" in r:
                rows.append(r)
        except Exception:
            pass
    return rows


rows = load(os.path.join(BASE, "exp10_results.jsonl")) + load(os.path.join(BASE, "exp10b_results.jsonl"))
by = collections.defaultdict(dict)
for r in rows:
    by[(r["dataset"], r["image"])][r["method"]] = r

better = []
for (ds, img), v in by.items():
    if not all(m in v for m in ("whole", "uniform", "adaptive", "clipped")):
        continue
    w, a, c = v["whole"]["psnr"], v["adaptive"]["psnr"], v["clipped"]["psnr"]
    if a > w or c > w:
        better.append(dict(ds=ds, img=img, whole=w, uniform=v["uniform"]["psnr"],
                           adaptive=a, clipped=c, best=max(a, c) - w))
better.sort(key=lambda x: -x["best"])

copied = 0
for b in better:
    stem = os.path.splitext(b["img"])[0]
    tag = f"{b['ds']}_{stem}"
    for m in ("whole", "adaptive", "clipped"):
        src = os.path.join(OUT, f"{tag}_{m}.svg")
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(DST, f"{tag}_{m}.svg"))
            copied += 1

lines = [
    "# 动态分配「优于整图」的样例",
    "",
    f"> 共 {len(better)} 张（49 张测试图中）；按最佳增益排序。",
    "> 每组含 `_whole.svg` / `_adaptive.svg` / `_clipped.svg`（矢量，可编辑），以及同名 `.png` 预览。",
    "",
    "| # | 数据集 | 图片 | whole | uniform | adaptive | clipped | 最佳Δ |",
    "|---|---|---|---|---|---|---|---|",
]
for i, b in enumerate(better, 1):
    lines.append(f"| {i} | {b['ds']} | {b['img']} | {b['whole']:.2f} | {b['uniform']:.2f} "
                 f"| {b['adaptive']:.2f} | {b['clipped']:.2f} | {b['best']:+.2f} |")

set5 = [b for b in better if b["ds"] == "set5"]
lines += ["", "## Set5 单独看（5 张里 3 好 2 差）", ""]
set5_all = [(img, v) for (ds, img), v in by.items()
            if ds == "set5" and all(m in v for m in ("whole", "adaptive", "clipped"))]
for img, v in sorted(set5_all, key=lambda x: x[0]):
    d = max(v["adaptive"]["psnr"], v["clipped"]["psnr"]) - v["whole"]["psnr"]
    lines.append(f"- {img}: whole {v['whole']['psnr']:.2f} → adaptive {v['adaptive']['psnr']:.2f} / "
                 f"clipped {v['clipped']['psnr']:.2f}（最佳 {d:+.2f}）")

open(os.path.join(DST, "README.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
print(f"copied {copied} svg, {len(better)} images -> {DST}")
