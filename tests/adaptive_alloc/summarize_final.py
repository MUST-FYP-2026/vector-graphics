#!/usr/bin/env python3
"""最终汇总：whole / uniform / adaptive(原版) / clipped(限制比例) 四方对比。"""
import collections
import json
import statistics as st

FILES = ["exp10_results.jsonl", "exp10b_results.jsonl"]
METHODS = ["whole", "uniform", "adaptive", "clipped"]


def load(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                r = json.loads(line)
                if "psnr" in r:
                    rows.append(r)
            except Exception:
                pass
    return rows


rows = []
for p in FILES:
    rows += load(p)

by_img = collections.defaultdict(dict)
for r in rows:
    by_img[(r["dataset"], r["image"])][r["method"]] = r

complete = {k: v for k, v in by_img.items() if all(m in v for m in METHODS)}
groups = collections.defaultdict(list)
for (ds, img), v in complete.items():
    groups[ds].append(v)
groups["ALL"] = list(complete.values())

order = ["set5", "set14", "bsd100", "platform", "ALL"]
print(f"complete images: {len(complete)} (of {len(by_img)})")
print()
print("| Dataset | N | whole | uniform | adaptive | clipped | Δ(clip-whole) | Δ(clip-uniform) | clip win |")
print("|---|---|---|---|---|---|---|---|---|")
for ds in order:
    vs = groups.get(ds, [])
    if not vs:
        continue
    vals = {m: [v[m]["psnr"] for v in vs] for m in METHODS}
    d1 = [a - b for a, b in zip(vals["clipped"], vals["whole"])]
    d2 = [a - b for a, b in zip(vals["clipped"], vals["uniform"])]
    wins = sum(1 for v in vs if v["clipped"]["psnr"] >= max(v[m]["psnr"] for m in METHODS))
    print(f"| {ds} | {len(vs)} | {st.mean(vals['whole']):.2f} | {st.mean(vals['uniform']):.2f} "
          f"| {st.mean(vals['adaptive']):.2f} | {st.mean(vals['clipped']):.2f} "
          f"| {st.mean(d1):+.2f} | {st.mean(d2):+.2f} | {wins}/{len(vs)} |")

print("\n### 差值分布（clipped - whole）")
for ds in order:
    vs = groups.get(ds, [])
    if not vs:
        continue
    d = [v["clipped"]["psnr"] - v["whole"]["psnr"] for v in vs]
    print(f"- {ds}: mean {st.mean(d):+.2f}, median {st.median(d):+.2f}, "
          f"min {min(d):+.2f}, max {max(d):+.2f}, std {st.pstdev(d):.2f}")

summary = {}
for ds in order:
    vs = groups.get(ds, [])
    if not vs:
        continue
    vals = {m: [v[m]["psnr"] for v in vs] for m in METHODS}
    summary[ds] = {
        "n": len(vs),
        **{m: round(st.mean(vals[m]), 3) for m in METHODS},
        "delta_clipped_whole": round(st.mean([a - b for a, b in zip(vals["clipped"], vals["whole"])]), 3),
        "delta_clipped_uniform": round(st.mean([a - b for a, b in zip(vals["clipped"], vals["uniform"])]), 3),
        "delta_adaptive_whole": round(st.mean([a - b for a, b in zip(vals["adaptive"], vals["whole"])]), 3),
        "clipped_wins": sum(1 for v in vs if v["clipped"]["psnr"] >= max(v[m]["psnr"] for m in METHODS)),
    }
json.dump(summary, open("exp10_final_summary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("\nsaved exp10_final_summary.json")
