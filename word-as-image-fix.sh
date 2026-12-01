#!/bin/bash
# 修复 diffusers 0.27 与新版 huggingface_hub 的兼容（cached_download 被移除）
set -u
/root/miniconda3/envs/word/bin/pip install -i https://pypi.tuna.tsinghua.edu.cn/simple "huggingface_hub==0.23.5" 2>&1 | tail -3
echo "=== import check ==="
/root/miniconda3/envs/word/bin/python - <<'PY'
import diffusers, transformers, huggingface_hub, torch
print("diffusers", diffusers.__version__)
print("transformers", transformers.__version__)
print("hf_hub", huggingface_hub.__version__)
print("torch", torch.__version__, "cuda", torch.cuda.is_available())
import pydiffvg
print("pydiffvg OK")
PY
echo "=== patch check ==="
grep -n "token=" /root/autodl-tmp/word/code/losses.py | head -2
grep -n "stable-diffusion" /root/autodl-tmp/word/code/config/base.yaml
echo DONE
