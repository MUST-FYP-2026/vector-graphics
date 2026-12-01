#!/usr/bin/env python3
"""实验 8 收尾：从云机取回 Bézier Splatting 产物，补算 SVG 口径指标。

- 下载：metrics.json/csv（final.png vs GT）、svg/*.svg、results/*.png、训练/转换日志
- 本地计算：SVG 渲染 vs GT512 的 PSNR（declared 与 fair 同口径，均为 512）
- 汇总：exp8/exp8_results.json
"""
from __future__ import annotations

import json
import os
import subprocess

BASE = os.path.dirname(os.path.abspath(__file__))
EXP = os.path.join(BASE, "exp8")
GT = os.path.join(EXP, "gt512")
HOST = "connect.westc.seetacloud.com"
PORT = "52549"
REMOTE = "/root/autodl-tmp/exp8"
NAMES = ["e8_bbb", "e8_lineart", "e8_warm"]


def sh(cmd, timeout=1800):
    print("[cmd] " + " ".join(cmd), flush=True)
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def fetch():
    os.makedirs(os.path.join(EXP, "svg"), exist_ok=True)
    os.makedirs(os.path.join(EXP, "results"), exist_ok=True)
    sh(["scp", "-P", PORT, "-o", "BatchMode=yes",
        f"root@{HOST}:{REMOTE}/metrics.json", f"{EXP}/metrics.json"], 300)
    sh(["scp", "-P", PORT, "-o", "BatchMode=yes",
        f"root@{HOST}:{REMOTE}/metrics.csv", f"{EXP}/metrics.csv"], 300)
    for n in NAMES:
        sh(["scp", "-P", PORT, "-o", "BatchMode=yes",
            f"root@{HOST}:{REMOTE}/svg/{n}.svg", f"{EXP}/svg/{n}.svg"], 300)
        sh(["scp", "-P", PORT, "-o", "BatchMode=yes",
            f"root@{HOST}:{REMOTE}/results/{n}.png", f"{EXP}/results/{n}.png"], 600)
        sh(["scp", "-P", PORT, "-o", "BatchMode=yes",
            f"root@{HOST}:{REMOTE}/train_{n}.log", f"{EXP}/train_{n}.log"], 300)
        sh(["scp", "-P", PORT, "-o", "BatchMode=yes",
            f"root@{HOST}:{REMOTE}/svg_{n}.log", f"{EXP}/svg_{n}.log"], 300)


def svg_metrics():
    out = {}
    for n in NAMES:
        gt = os.path.join(GT, f"{n}.png")
        svg = os.path.join(EXP, "svg", f"{n}.svg")
        if not (os.path.exists(gt) and os.path.exists(svg)):
            out[n] = {"error": "missing gt/svg"}
            continue
        r = subprocess.run(["node", os.path.join(BASE, "exp7_metrics.js"), gt, svg],
                          capture_output=True, text=True, timeout=600)
        if r.returncode != 0:
            out[n] = {"error": (r.stderr or "")[-300:]}
            continue
        d = json.loads(r.stdout)["svgs"][f"{n}.svg"]
        out[n] = d
    return out


def main():
    fetch()

    cloud = {}
    mp = os.path.join(EXP, "metrics.json")
    if os.path.exists(mp):
        cloud = json.load(open(mp, encoding="utf-8"))
    per = {r["image"]: r for r in cloud.get("per_image", [])}

    svgm = svg_metrics()
    records = []
    for n in NAMES:
        png_name = f"{n}.png"
        c = per.get(png_name, {})
        rec = {
            "image": n,
            "curves": 512,
            "psnr_final_png": c.get("psnr"),
            "ssim_final_png": c.get("ssim"),
            "psnr_svg_declared": svgm.get(n, {}).get("declared", {}).get("psnr"),
            "psnr_svg_fair": svgm.get(n, {}).get("fair", {}).get("psnr"),
        }
        records.append(rec)
    # 训练耗时：从日志里读（vectorize.py 的 summary 在云机；这里用日志时间戳跨度无法得到，保留云端 summary）
    summary = {"bezier_splatting": records, "cloud_average": cloud.get("average", {}),
               "notes": "PSNR final_png=云机 evaluate.py（512 GT）；psnr_svg=本地 SVG 矢量渲染；两者差距反映 to_svg 保真度"}
    with open(os.path.join(EXP, "exp8_results.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
