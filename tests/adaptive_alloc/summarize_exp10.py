#!/usr/bin/env python3
"""汇总 exp10 动态分配实验：whole / uniform / adaptive 对比。"""
import collections
import json
import statistics as st

ROWS = [json.loads(l) for l in open("exp10_results.jsonl", encoding="utf-8") if l.strip()]
ROWS = [r for r in ROWS if "psnr" in r]

by_img = collections.defaultdict(dict)
for r in ROWS:
    by_img[(r["dataset"], r["image"])][r["method"]] = r

complete = {k: v for k, v in by_img.items() if len(v) == 3}
groups = collections.defaultdict(list)
for (ds, img), v in complete.items():
    groups[ds].append(v)
groups["ALL"] = list(complete.values())

order = ["set5", "set14", "bsd100", "platform", "ALL"]
print("| Dataset | N | whole | uniform | adaptive | Δ(adapt-whole) | Δ(adapt-uniform) | adaptive win |")
print("|---|---|---|---|---|---|---|---|")
for ds in order:
    vs = groups.get(ds, [])
    if not vs:
        continue
    w = [v["whole"]["psnr"] for v in vs]
    u = [v["uniform"]["psnr"] for v in vs]
    a = [v["adaptive"]["psnr"] for v in vs]
    d1 = [x - y for x, y in zip(a, w)]
    d2 = [x - y for x, y in zip(a, u)]
    wins = sum(1 for v in vs if v["adaptive"]["psnr"] >= max(v["whole"]["psnr"], v["uniform"]["psnr"]))
    print(f"| {ds} | {len(vs)} | {st.mean(w):.2f} | {st.mean(u):.2f} | {st.mean(a):.2f} "
          f"| {st.mean(d1):+.2f} | {st.mean(d2):+.2f} | {wins}/{len(vs)} |")

print("\n### 差值分布（adaptive - whole）")
for ds in order:
    vs = groups.get(ds, [])
    if not vs:
        continue
    d = [v["adaptive"]["psnr"] - v["whole"]["psnr"] for v in vs]
    print(f"- {ds}: mean {st.mean(d):+.2f}, median {st.median(d):+.2f}, "
          f"min {min(d):+.2f}, max {max(d):+.2f}, std {st.pstdev(d):.2f}")

print("\n### 逐图明细（按 Δ adaptive-whole 排序）")
print("| dataset | image | whole | uniform | adaptive | Δ(a-w) | Δ(a-u) |")
print("|---|---|---|---|---|---|---|")
items = []
for (ds, img), v in complete.items():
    items.append((ds, img, v))
items.sort(key=lambda x: x[2]["adaptive"]["psnr"] - x[2]["whole"]["psnr"], reverse=True)
for ds, img, v in items:
    w, u, a = v["whole"]["psnr"], v["uniform"]["psnr"], v["adaptive"]["psnr"]
    print(f"| {ds} | {img} | {w:.2f} | {u:.2f} | {a:.2f} | {a-w:+.2f} | {a-u:+.2f} |")

summary = {}
for ds in order:
    vs = groups.get(ds, [])
    if not vs:
        continue
    summary[ds] = {
        "n": len(vs),
        "whole": round(st.mean([v["whole"]["psnr"] for v in vs]), 3),
        "uniform": round(st.mean([v["uniform"]["psnr"] for v in vs]), 3),
        "adaptive": round(st.mean([v["adaptive"]["psnr"] for v in vs]), 3),
        "delta_adaptive_whole": round(st.mean([v["adaptive"]["psnr"] - v["whole"]["psnr"] for v in vs]), 3),
        "delta_adaptive_uniform": round(st.mean([v["adaptive"]["psnr"] - v["uniform"]["psnr"] for v in vs]), 3),
        "adaptive_wins": sum(1 for v in vs if v["adaptive"]["psnr"] >= max(v["whole"]["psnr"], v["uniform"]["psnr"])),
    }
json.dump(summary, open("exp10_summary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("\nsaved exp10_summary.json")
