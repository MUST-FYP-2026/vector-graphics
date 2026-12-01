#!/bin/bash
# 运行 Word-As-Image 单例推理（论文默认实验配置：BUNNY 词，优化字母 Y，KaushanScript 字体）
set -u
cd /root/autodl-tmp/word || exit 0
export HF_ENDPOINT=https://hf-mirror.com
export CUDA_VISIBLE_DEVICES=0
mkdir -p code/data/init output
echo "=== env ==="
nvidia-smi --query-gpu=name,memory.used,memory.total --format=csv,noheader

# GPU 显存/利用率采样（每 5 s）
( while true; do nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv,noheader,nounits; sleep 5; done ) > gpu_mem.log 2>&1 &
samp=$!

start=$(date +%s)
timeout 2400 /root/miniconda3/envs/word/bin/python code/main.py \
  --experiment conformal_0.5_dist_pixel_100_kernel201 \
  --semantic_concept BUNNY --word BUNNY --optimized_letter Y \
  --font KaushanScript-Regular --seed 0 --use_wandb 0 > run_main.log 2>&1
code=$?
elapsed=$(( $(date +%s) - start ))
kill "$samp" 2>/dev/null

echo "=== run done: elapsed=${elapsed}s exit=${code} ==="
tail -25 run_main.log
echo "=== gpu peak (MiB / util%) ==="
awk -F', ' 'BEGIN{mmax=0;umax=0} {if($1+0>mmax)mmax=$1+0; if($2+0>umax)umax=$2+0} END{print "peak_mem_MiB="mmax, "peak_util_pct="umax}' gpu_mem.log
echo "=== outputs ==="
find output -type f \( -name '*.svg' -o -name '*.png' -o -name '*.mp4' \) | grep -v 'video-' | head -20
echo "video frames: $(find output -type f -name '*.svg' | grep -c 'video-svg') svg, $(find output -type f -name '*.png' | grep -c 'video-png') png"
echo DONE
