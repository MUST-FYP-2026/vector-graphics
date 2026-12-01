#!/bin/bash
# 云机 Word-As-Image 环境探针
set -u
PY=/root/miniconda3/envs/svg/bin/python
echo "=== disk ==="
df -h /root/autodl-tmp | tail -1
echo "=== python/torch ==="
$PY -c "import sys,torch; print('python', sys.version.split()[0]); print('torch', torch.__version__, 'cuda', torch.cuda.is_available())"
echo "=== key packages ==="
$PY - <<'PY'
import importlib.util as u
mods = ["diffusers","transformers","accelerate","safetensors","pydiffvg","matplotlib","wandb","easydict","svgwrite","svgpathtools","cssutils","numba","kornia","ftfy","scipy","skimage","shapely","freetype","cv2"]
for m in mods:
    print(f"{m:14s}", "OK" if u.find_spec(m) else "MISSING")
PY
echo "=== diffusers version ==="
$PY -c "import diffusers; print(diffusers.__version__)" 2>/dev/null || true
echo "=== HF cache ==="
ls -la /root/.cache/huggingface 2>/dev/null | head -8
du -sh /root/.cache/huggingface 2>/dev/null || true
echo "=== stable-diffusion dirs ==="
find /root -maxdepth 4 -iname '*stable*diffusion*' -o -maxdepth 4 -iname '*sd-v1*' 2>/dev/null | head -10
echo "=== network (hf) ==="
timeout 8 curl -sI https://huggingface.co 2>&1 | head -3
echo "=== network (hf-mirror) ==="
timeout 8 curl -sI https://hf-mirror.com 2>&1 | head -3
echo "=== fonts in Word repo (if uploaded) ==="
ls /root/autodl-tmp/SVG 2>/dev/null
ls /root/autodl-tmp/word 2>/dev/null
echo DONE
