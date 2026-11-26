#!/usr/bin/env python3
"""实验 6 的本地编排：把 4 块测试图与云机脚本传上去，跑三组加速对照，取回结果。

云机三组（详见 exp6_cloud.sh）：
  A  4 张图，逐个独立进程推理（= 当前服务的真实行为，每张重新加载模型）
  B  4 张图，一个进程内批处理（inference.py --input_path 传目录）
  C  2 张图，两个进程并发（尝试 GPU 并行）
输出：exp6/exp6_results.json、exp6/raw_run.log
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import time

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, "exp6")
os.makedirs(OUT, exist_ok=True)

HOST = "connect.westc.seetacloud.com"
PORT = "52549"
USER = "root"
REMOTE_DIR = "/root/autodl-tmp/exp6"
TILES = [os.path.join(BASE, "exp4", f"tile_h16_{i}.png") for i in range(4)]

SSH = ["ssh", "-p", PORT, "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", f"{USER}@{HOST}"]
SCP = ["scp", "-P", PORT, "-o", "BatchMode=yes", "-o", "ConnectTimeout=20"]


def run(cmd, timeout=1800):
    print("[cmd] " + " ".join(cmd), flush=True)
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def main() -> None:
    for p in TILES:
        if not os.path.exists(p):
            raise SystemExit(f"missing tile: {p}")

    r = run(SSH + [f"mkdir -p {REMOTE_DIR}/tiles"], timeout=120)
    if r.returncode != 0:
        raise SystemExit("remote mkdir failed: " + r.stderr[-800:])
    print(r.stdout.strip())

    r = run(SCP + TILES + [f"{USER}@{HOST}:{REMOTE_DIR}/tiles/"], timeout=600)
    if r.returncode != 0:
        raise SystemExit("scp tiles failed: " + r.stderr[-800:])
    r = run(SCP + [os.path.join(BASE, "exp6_cloud.sh"), f"{USER}@{HOST}:{REMOTE_DIR}/"], timeout=300)
    if r.returncode != 0:
        raise SystemExit("scp script failed: " + r.stderr[-800:])

    t0 = time.time()
    r = run(SSH + [f"bash {REMOTE_DIR}/exp6_cloud.sh"], timeout=1800)
    wall = round(time.time() - t0, 1)
    print("--- remote output ---", flush=True)
    print(r.stdout, flush=True)
    if r.stderr.strip():
        print("--- remote stderr ---", flush=True)
        print(r.stderr[-2000:], flush=True)

    with open(os.path.join(OUT, "raw_run.log"), "w", encoding="utf-8") as f:
        f.write(r.stdout)
        f.write("\n--- stderr ---\n")
        f.write(r.stderr)

    text = r.stdout
    res: dict = {"ssh_exit": r.returncode, "wall_seconds": wall, "runs": {}, "svg_counts": {}, "raw_log": os.path.join(OUT, "raw_run.log")}
    for i in range(4):
        m = re.search(rf"A_run_{i} exit=(\d+) ms=(\d+)", text)
        if m:
            res["runs"].setdefault("A", []).append({"index": i, "exit": int(m.group(1)), "ms": int(m.group(2))})
    for key in ("A_total_ms", "B_total_ms", "C_total_ms"):
        m = re.search(rf"{key}=(\d+)", text)
        if m:
            res["total_ms"] = res.get("total_ms", {})
            res["total_ms"][key[0]] = int(m.group(1))
    for key in ("A_svg_count", "B_svg_count", "C_svg_count"):
        m = re.search(rf"{key}=(\d+)", text)
        if m:
            res["svg_counts"][key[0]] = int(m.group(1))
    for key in ("B_exit", "C_exit_0", "C_exit_1"):
        m = re.search(rf"{key}=(\d+)", text)
        if m:
            res["runs"].setdefault(key, m.group(1))
    gpu = re.search(r"memory\.total\r?\n(.*)", text)
    if gpu:
        res["gpu_line"] = gpu.group(1).strip()

    with open(os.path.join(OUT, "exp6_results.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
    print(json.dumps(res, ensure_ascii=False, indent=2), flush=True)


if __name__ == "__main__":
    main()
