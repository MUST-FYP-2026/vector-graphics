#!/bin/bash
# 实验 6：SuperSVG 加速尝试 —— 模型复用（批处理）与多进程并行
# 在云机上运行，测量：
#   A) 4 张图，逐个独立进程推理（当前服务的实际行为：每张都重新加载模型）
#   B) 4 张图，一个进程内批处理（inference.py 支持 --input_path 传目录）
#   C) 2 张图，两个进程同时推理（GPU 并行尝试，观察是否 OOM/变慢）
set -u

H=/root/autodl-tmp/SVG/SuperSVG-master
PY=/root/miniconda3/envs/svg/bin/python
D=/root/autodl-tmp/exp6
COMMON="--device cuda --path_num 1000 --optimize_iter 0 --refine_paths_per_segment 8 --refine_batch_size 64 --ckpt_dir weights --hf_repo_id JTUplayer/SuperSVG"

now() { date +%s%N; }

echo "=== env ==="
echo "host=$(hostname)"
nvidia-smi --query-gpu=name,memory.used,memory.total --format=csv,noheader
test -d "$H/weights" && echo "weights_dir=ok" || echo "weights_dir=MISSING"
ls -1 "$D/tiles" | head -10

cd "$H" || { echo "FATAL: no $H"; exit 0; }

echo "=== A: 4 sequential single-image processes ==="
rm -rf "$D/outA"; mkdir -p "$D/outA"
t0=$(now)
for i in 0 1 2 3; do
  s=$(now)
  $PY inference.py --input_path "$D/tiles/tile_h16_$i.png" --output_dir "$D/outA/$i" $COMMON > "$D/outA/log_$i.txt" 2>&1
  e=$?
  t=$(now)
  echo "A_run_$i exit=$e ms=$(( (t-s)/1000000 ))"
done
t1=$(now); echo "A_total_ms=$(( (t1-t0)/1000000 ))"
echo "A_svg_count=$(find "$D/outA" -name '*.svg' | wc -l)"

echo "=== B: one process, directory input (model loaded once) ==="
rm -rf "$D/outB"; mkdir -p "$D/outB"
t0=$(now)
$PY inference.py --input_path "$D/tiles" --output_dir "$D/outB" $COMMON > "$D/outB/log.txt" 2>&1
echo "B_exit=$?"
t1=$(now); echo "B_total_ms=$(( (t1-t0)/1000000 ))"
echo "B_svg_count=$(find "$D/outB" -name '*.svg' | wc -l)"
tail -3 "$D/outB/log.txt"

echo "=== C: 2 concurrent single-image processes (GPU sharing attempt) ==="
rm -rf "$D/outC"; mkdir -p "$D/outC"
t0=$(now)
$PY inference.py --input_path "$D/tiles/tile_h16_0.png" --output_dir "$D/outC/0" $COMMON > "$D/outC/log_0.txt" 2>&1 &
p0=$!
$PY inference.py --input_path "$D/tiles/tile_h16_1.png" --output_dir "$D/outC/1" $COMMON > "$D/outC/log_1.txt" 2>&1 &
p1=$!
wait $p0; e0=$?
wait $p1; e1=$?
t1=$(now); echo "C_total_ms=$(( (t1-t0)/1000000 ))"; echo "C_exit_0=$e0 C_exit_1=$e1"
echo "C_svg_count=$(find "$D/outC" -name '*.svg' | wc -l)"
nvidia-smi --query-gpu=memory.used --format=csv,noheader
echo "=== DONE ==="
