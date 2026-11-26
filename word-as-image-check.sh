#!/bin/bash
# 检查 word 环境依赖与代码适配
set -u
PY=/root/miniconda3/envs/word/bin/python
echo "=== imports ==="
$PY - <<'PY'
import torch, torchvision, diffusers, transformers, kornia, shapely, freetype, bezier, wandb, tqdm, matplotlib, easydict, yaml, cv2
import pydiffvg
print("torch", torch.__version__, "cuda", torch.cuda.is_available())
print("torchvision", torchvision.__version__)
print("diffusers", diffusers.__version__)
print("transformers", transformers.__version__)
print("pydiffvg OK, kornia", kornia.__version__)
PY
echo "=== patch check ==="
grep -n "token=" /root/autodl-tmp/word/code/losses.py | head -2
grep -n "stable-diffusion" /root/autodl-tmp/word/code/config/base.yaml
echo "=== files ==="
ls /root/autodl-tmp/word/code/data/fonts | head -3
ls /root/autodl-tmp/word/code/data | head
echo DONE
