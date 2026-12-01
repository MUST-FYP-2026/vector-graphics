#!/bin/bash
# Word-As-Image 第二个示例：NATURE 词、优化字母 T、HobeauxRococeaux-Sherman 字体
set -u
cd /root/autodl-tmp/word || exit 0
export HF_ENDPOINT=https://hf-mirror.com
export CUDA_VISIBLE_DEVICES=0
mkdir -p code/data/init output
echo "=== run2 start $(date +%H:%M:%S) ==="
start=$(date +%s)
timeout 2400 /root/miniconda3/envs/word/bin/python code/main.py \
  --experiment conformal_0.5_dist_pixel_100_kernel201 \
  --semantic_concept LEAVES --word NATURE --optimized_letter T \
  --font HobeauxRococeaux-Sherman --seed 0 --use_wandb 0 > run_main2.log 2>&1
code=$?
echo "=== run2 done elapsed=$(( $(date +%s) - start ))s exit=$code ==="
tail -6 run_main2.log | tr '\r' '\n' | tail -6
base="output/conformal_0.5_dist_pixel_100_kernel201_NATURE/HobeauxRococeaux-Sherman/HobeauxRococeaux-Sherman_T_scaled_concept_LEAVES_seed_0"
find "$base" -maxdepth 2 -type f \( -name '*.svg' -o -name '*.png' -o -name '*.mp4' \) | head -10
echo DONE
