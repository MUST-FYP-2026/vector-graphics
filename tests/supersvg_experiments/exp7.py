#!/usr/bin/env python3
"""实验 7：VTracer vs SuperSVG 公平对比（多图扩展）。

- 测试集：平台 test_image 中 7 张不重复位图（含 1 张竖图），未人工分类，附内容统计（色数/边缘密度）。
- VTracer：color_precision = 4..8（路径数随 cp 上升）。
- SuperSVG：path_num = 500 / 1000 / 2000 / 5000（tile=1, optimize_iter=0）。
- 评测：exp7_metrics.js 同时对每个 SVG 算「声明尺寸口径」与「原生矢量渲染口径」。
输出：exp7/exp7_results.json（逐图逐配置 + 汇总）、exp7/*.svg
"""
from __future__ import annotations

import json
import os
import statistics
import subprocess
import time

import numpy as np
from PIL import Image

from run_experiments import BASE, call_supersvg, call_vtracer, save_svg

NODE = "node"
EXP = os.path.join(BASE, "exp7")
os.makedirs(EXP, exist_ok=True)
IMG_DIR = os.path.normpath(os.path.join(BASE, "..", "..", "test_image"))

IMAGES = [
    ("08af53e1515fddb0d41b3faa33c436ef.jpg", "warm_1079x1080"),
    ("5956561b6227de33646c2939141dc097.jpg", "img_678x677"),
    ("699757c74997579948107c844adcd367.jpg", "img_524x528"),
    ("75e1147782fa85986214d2c6a0a35e86.jpg", "img_473x486"),
    ("IMG_4648.JPG", "img_500x500"),
    ("bbb235ca405cdedfee87459117a38e19.jpg", "bbb_1059x1055"),
    ("eacbc36ba9a8d5ca43959fda3e7495c6.jpeg", "portrait_1600x2578"),
]
VT_CP = [4, 5, 6, 7, 8]
SS_P = [500, 1000, 2000, 5000]


def img_stats(path: str) -> dict:
    im = Image.open(path).convert("RGB")
    w, h = im.size
    small = im.resize((256, max(1, round(256 * h / w))))
    arr = np.asarray(small).astype(np.float32)
    colors = len(set(map(tuple, arr.reshape(-1, 3).astype(np.uint8))))
    g = np.abs(np.diff(arr, axis=0)).mean() + np.abs(np.diff(arr, axis=1)).mean()
    return {"width": w, "height": h, "unique_colors_256": colors, "edge_energy": round(float(g), 2)}


def node_metrics(img_path: str, svg_paths: list) -> dict:
    r = subprocess.run([NODE, os.path.join(BASE, "exp7_metrics.js"), img_path] + svg_paths,
                       capture_output=True, text=True, timeout=1800)
    if r.returncode != 0:
        return {"error": (r.stderr or "")[-400:]}
    return json.loads(r.stdout.strip())


def main() -> None:
    records = []
    images_meta = []
    for fname, label in IMAGES:
        img = os.path.join(IMG_DIR, fname)
        stem = os.path.splitext(fname)[0]
        st = img_stats(img)
        images_meta.append({"file": fname, "label": label, **st})
        print(f"=== 图 {label} {st} 开始 {time.strftime('%H:%M:%S')} ===", flush=True)

        pending = []  # (entry, svg_path)
        for cp in VT_CP:
            out = os.path.join(EXP, f"{stem}_vtracer_cp{cp}.svg")
            r = call_vtracer(img, {"color_precision": cp})
            save_svg(r["svg"], out)
            pending.append(({"image": label, "engine": "vtracer", "param": f"cp{cp}",
                             "paths": r["paths"], "bytes": r["bytes"],
                             "wall_seconds": r["wall_seconds"],
                             "server_elapsed_ms": r.get("server_elapsed_ms")}, out))
        for pn in SS_P:
            out = os.path.join(EXP, f"{stem}_supersvg_p{pn}.svg")
            r = call_supersvg(img, pn, tile=1)
            save_svg(r["svg"], out)
            pending.append(({"image": label, "engine": "supersvg", "param": f"p{pn}",
                             "paths": r["paths"], "bytes": r["bytes"],
                             "wall_seconds": r["wall_seconds"],
                             "server_elapsed_ms": r.get("server_elapsed_ms")}, out))

        mt = node_metrics(img, [p for _, p in pending])
        svgs = mt.get("svgs", {})
        for entry, out in pending:
            key = os.path.basename(out)
            m = svgs.get(key, {})
            entry["mse_declared"] = m.get("declared", {}).get("mse")
            entry["psnr_declared"] = m.get("declared", {}).get("psnr")
            entry["mse_fair"] = m.get("fair", {}).get("mse")
            entry["psnr_fair"] = m.get("fair", {}).get("psnr")
            entry["svg"] = out
            records.append(entry)
        print(f"  [{label}] 完成 {len(pending)} 组，时间 {time.strftime('%H:%M:%S')}", flush=True)

    # 汇总：按引擎×参数取跨图均值
    summary = []
    for engine, params in (("vtracer", [f"cp{c}" for c in VT_CP]),
                           ("supersvg", [f"p{p}" for p in SS_P])):
        for param in params:
            rows = [r for r in records if r["engine"] == engine and r["param"] == param
                    and r.get("psnr_fair") is not None]
            if not rows:
                continue
            summary.append({
                "engine": engine, "param": param,
                "n": len(rows),
                "paths_mean": round(statistics.mean(r["paths"] for r in rows), 1),
                "bytes_mean": int(statistics.mean(r["bytes"] for r in rows)),
                "wall_mean": round(statistics.mean(r["wall_seconds"] for r in rows), 2),
                "psnr_fair_mean": round(statistics.mean(r["psnr_fair"] for r in rows), 2),
                "psnr_declared_mean": round(statistics.mean(r["psnr_declared"] for r in rows), 2),
            })

    out = {"images": images_meta, "records": records, "summary": summary}
    with open(os.path.join(EXP, "exp7_results.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(json.dumps(summary, ensure_ascii=False, indent=2), flush=True)
    print("=== 实验7 完成 ===", flush=True)


if __name__ == "__main__":
    main()
