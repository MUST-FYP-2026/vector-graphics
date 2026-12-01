#!/usr/bin/env python3
"""实验2：方案 B/D 对照（原版 vs 方案B vs 方案D），同图同参。

通过 SSH 在云机上用 supersvg_patch.py 切换 inference.py 常量，
每切换一次跑一组推理（通过本机 8002 隧道），最后还原。
"""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from run_experiments import call_supersvg, save_svg, BASE

SSH = ["ssh", "-p", "52549", "-o", "ConnectTimeout=12", "-o", "BatchMode=yes",
       "root@connect.westc.seetacloud.com"]
CLOUD_INF = "/root/autodl-tmp/SVG/SuperSVG-master/inference.py"
PATCH = "/root/autodl-tmp/SVG/supersvg-service/scripts/supersvg_patch.py"
PY_CLOUD = "/root/miniconda3/envs/svg/bin/python"
NODE = "node"
IMG = r"c:\Users\28764\Desktop\source\FYP\vector-graphics\test_image\bbb235ca405cdedfee87459117a38e19.jpg"
PATH_NUM = 1000


def ssh(cmd: str) -> str:
    r = subprocess.run(SSH + [cmd], capture_output=True, text=True,
                       encoding="utf-8", errors="replace", timeout=120)
    return (r.stdout or "").strip()


def patch_cmd(args: str) -> str:
    return ssh(f"{PY_CLOUD} {PATCH} --inference {CLOUD_INF} {args}")


def run_one(name: str, plan: str) -> dict:
    out = os.path.join(BASE, f"exp2_{name}.svg")
    print(f"=== {name} ({plan}) 开始 {time.strftime('%H:%M:%S')} ===", flush=True)
    r = call_supersvg(IMG, PATH_NUM, tile=1)
    save_svg(r["svg"], out)
    m = subprocess.run([NODE, os.path.join(BASE, "metrics.js"), IMG, out],
                       capture_output=True, text=True, timeout=180)
    metrics = json.loads(m.stdout.strip()) if m.returncode == 0 else {"error": m.stderr.strip()[:300]}
    entry = {"name": name, "plan": plan, "path_num": PATH_NUM,
             **{k: v for k, v in r.items() if k != "svg"}, **metrics}
    print(json.dumps(entry, ensure_ascii=False), flush=True)
    return entry


def main() -> None:
    results = []
    print("=== 初始常量 ===", flush=True)
    print(patch_cmd("--status"), flush=True)

    results.append(run_one("baseline", "原版"))

    print(patch_cmd("--plan B --apply"), flush=True)
    print("patch后:", patch_cmd("--status"), flush=True)
    results.append(run_one("B", "方案B"))

    print(patch_cmd("--revert"), flush=True)
    print(patch_cmd("--plan D --apply"), flush=True)
    print("patch后:", patch_cmd("--status"), flush=True)
    results.append(run_one("D", "方案D"))

    print(patch_cmd("--revert"), flush=True)
    print("还原后:", patch_cmd("--status"), flush=True)

    with open(os.path.join(BASE, "exp2_results.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print("=== 实验2 完成 ===", flush=True)


if __name__ == "__main__":
    main()
