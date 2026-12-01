#!/bin/bash
# 用 v2 导出器把 3 个 checkpoint 转成 SVG
set -u
BS=/root/miniconda3/envs/bs/bin/python
SRC=/root/autodl-tmp/bs_deploy/Bezier_splatting-main
D=/root/autodl-tmp/exp8
DS=/root/autodl-tmp/dataset
cd /root/autodl-tmp/bs_deploy || exit 0
for n in e8_bbb e8_lineart e8_warm; do
  echo "=== v2 $n ==="
  s=$(date +%s)
  $BS to_svg_v2.py --src_dir "$SRC" \
      --checkpoint "$SRC/checkpoints/DIV2K/GaussianImage_Cholesky_svg_10000_50000/$n/gaussian_model.pth.tar" \
      --image "$DS/DIV2K/$n.png" --num_curves 512 --out_dir "$D/svg" 2>&1 | tail -5
  echo "v2_${n}_seconds=$(( $(date +%s) - s ))"
done
ls -l "$D/svg"
echo DONE
