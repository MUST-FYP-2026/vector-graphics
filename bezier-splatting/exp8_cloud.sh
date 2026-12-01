#!/bin/bash
# 实验 8：Bézier Splatting 完整链路（云机 bs 环境执行）
# 对 3 张 512×512 测试图：train（论文默认闭曲线 512 条、10000 iter）→ final.png
#                       → to_svg.py 导出 SVG → evaluate.py 算 PSNR/SSIM
set -u
BS=/root/miniconda3/envs/bs/bin/python
SRC=/root/autodl-tmp/bs_deploy/Bezier_splatting-main
DEPLOY=/root/autodl-tmp/bs_deploy
D=/root/autodl-tmp/exp8
DS=/root/autodl-tmp/dataset
CKPTDIR=$SRC/checkpoints/DIV2K/GaussianImage_Cholesky_svg_10000_50000

mkdir -p "$D/results" "$D/svg"
cd "$DEPLOY" || { echo "FATAL: no $DEPLOY"; exit 0; }

echo "=== env ==="
hostname
nvidia-smi --query-gpu=name,memory.used --format=csv,noheader
$BS -c "import torch, gsplat, numpy, skimage; print('torch', torch.__version__, 'cuda', torch.cuda.is_available(), 'numpy', numpy.__version__)"
echo "dataset: $(ls /root/autodl-tmp/dataset/DIV2K | tr '\n' ' ')"

for name in e8_bbb e8_lineart e8_warm; do
  echo "=== TRAIN $name start $(date +%H:%M:%S) ==="
  s=$(date +%s)
  $BS vectorize.py --src_dir "$SRC" --dataset "$DS" --data_name DIV2K \
      --image "$name.png" --num_curves 512 --mode closed --iterations 10000 \
      --lr 0.01 --results_dir "$D/results" > "$D/train_$name.log" 2>&1
  e=$?
  echo "train_$name exit=$e seconds=$(( $(date +%s) - s ))"
  tail -3 "$D/train_$name.log"
  ls -l "$D/results/$name.png" 2>/dev/null

  ckpt="$CKPTDIR/$name/gaussian_model.pth.tar"
  if [ -f "$ckpt" ]; then
    echo "=== TO_SVG $name start $(date +%H:%M:%S) ==="
    s=$(date +%s)
    $BS to_svg.py --src_dir "$SRC" --checkpoint "$ckpt" \
        --image "$DS/DIV2K/$name.png" --num_curves 512 --mode closed \
        --bezier_degree 4 --out_dir "$D/svg" --render_png > "$D/svg_$name.log" 2>&1
    echo "svg_$name exit=$? seconds=$(( $(date +%s) - s ))"
    tail -3 "$D/svg_$name.log"
  else
    echo "svg_$name MISSING_CKPT: $ckpt"
  fi
done

echo "=== EVALUATE (final.png vs GT 512) ==="
$BS evaluate.py --render_dir "$D/results" --gt_dir "$DS/DIV2K" \
    --out "$D/metrics.csv" --json_out "$D/metrics.json" --scale
echo "=== FILES ==="
ls -l "$D/results" "$D/svg"
echo "=== DONE ==="
