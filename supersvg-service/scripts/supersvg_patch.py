#!/usr/bin/env python3
"""SuperSVG 质量提升方案 B / D 的源码常量 patch 工具（应用 / 回退 / 查看）。

不修改论文逻辑，只机械替换 ``inference.py`` 顶部的两个关键常量，用于后续在
云机上做对照实验：

- 方案 B（提升渲染分辨率）：``RENDER_WIDTH`` 512 -> 1024
  「无论输入多大都被压到 512×512」是最根本的质量上限，翻倍后超像素分割与
  可微渲染都在更高分辨率上做，细节更多。风险：模型按 512 训练，且
  ``REFINE_WIDTH=224`` 的 refine 阶段分辨率不随之改变，需实测确认收益。

- 方案 D（让 refine 真正生效）：``PATHS_PER_SEGMENT_FOR_SEGMENT_ESTIMATE`` 64 -> 32
  段数 = path_num / 该常量，减半后段数翻倍，coarse 阶段相对不足，
  refine 阶段才会大规模介入，否则在大 path_num 下 refine 基本被跳过。

用法（在云机 SuperSVG 源码目录下）：
    python supersvg_patch.py --inference ./inference.py --plan B --apply     # 方案 B
    python supersvg_patch.py --inference ./inference.py --plan D --apply     # 方案 D
    python supersvg_patch.py --inference ./inference.py --plan both --apply  # 同时
    python supersvg_patch.py --inference ./inference.py --status             # 查看当前值
    python supersvg_patch.py --inference ./inference.py --revert             # 回退到原始

apply 会先把原始文件备份为 ``<inference>.orig``（已存在则不覆盖），保证能
一键还原；对照实验建议「原始 vs 方案 B vs 方案 D」三组同图同参跑一遍。
"""

from __future__ import annotations

import argparse
import re
import shutil
import sys
from pathlib import Path

# 常量名 -> (原始值, 默认目标值)
PATCHES = {
    "B": ("RENDER_WIDTH", 512, 1024),
    "D": ("PATHS_PER_SEGMENT_FOR_SEGMENT_ESTIMATE", 64, 32),
}


def parse_args(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="SuperSVG 方案 B/D 常量 patch")
    p.add_argument("--inference", type=Path,
                   default=Path("reference/SuperSVG/SuperSVG-master/inference.py"),
                   help="inference.py 路径")
    p.add_argument("--plan", choices=["B", "D", "both"], default="both")
    p.add_argument("--render-width", type=int, default=1024,
                   help="方案 B 的 RENDER_WIDTH 目标值（默认 1024）")
    p.add_argument("--segment-estimate", type=int, default=32,
                   help="方案 D 的段数常量目标值（默认 32）")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--apply", action="store_true", help="应用 patch")
    g.add_argument("--revert", action="store_true", help="从备份回退")
    g.add_argument("--status", action="store_true", help="查看当前常量值")
    return p.parse_args(argv)


def _read_value(text: str, name: str) -> int | None:
    m = re.search(rf"^{name}\s*=\s*(\d+)", text, flags=re.M)
    return int(m.group(1)) if m else None


def _set_value(text: str, name: str, value: int) -> tuple[str, bool]:
    new, n = re.subn(rf"^{name}\s*=\s*\d+", f"{name} = {value}",
                     text, flags=re.M)
    return new, n > 0


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    path = args.inference
    if not path.exists():
        print(f"错误：找不到 inference.py：{path}")
        return 1

    # utf-8-sig：读取时自动剥离可能的 BOM，避免首行常量正则匹配失败
    text = path.read_text(encoding="utf-8-sig")
    bak = path.with_suffix(path.suffix + ".orig")

    if args.status:
        for plan, (name, orig, _) in PATCHES.items():
            val = _read_value(text, name)
            if val is None:
                print(f"[方案 {plan}] {name} = 未找到")
            elif val == orig:
                print(f"[方案 {plan}] {name} = {val}")
            else:
                print(f"[方案 {plan}] {name} = {val}  (已改动，原始值 {orig})")
        return 0

    if args.apply:
        if not bak.exists():
            shutil.copy2(path, bak)
            print(f"已备份原始文件 -> {bak}")

        targets = {}
        if args.plan in ("B", "both"):
            targets["B"] = args.render_width
        if args.plan in ("D", "both"):
            targets["D"] = args.segment_estimate

        for plan, value in targets.items():
            name, orig, _ = PATCHES[plan]
            cur = _read_value(text, name)
            text, ok = _set_value(text, name, value)
            if not ok:
                print(f"[方案 {plan}] 未找到 {name}，跳过")
                continue
            print(f"[方案 {plan}] {name}: {cur} -> {value}")
        path.write_text(text, encoding="utf-8")
        print(f"已写入 {path}")
        print("提示：改后请用同图同参跑一遍 inference.py 与原版对比，验证收益")
        return 0

    if args.revert:
        if not bak.exists():
            print(f"错误：找不到备份文件 {bak}，无法回退")
            return 1
        shutil.copy2(bak, path)
        bak.unlink()
        print(f"已从 {bak} 恢复，并删除备份")
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
