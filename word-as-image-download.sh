#!/bin/bash
# 下载 Stable Diffusion 1.5 权重到 word env 的 HF 缓存（用 hf-mirror）
set -u
PY=/root/miniconda3/envs/word/bin/python
export HF_ENDPOINT=https://hf-mirror.com
export HF_HUB_DISABLE_TELEMETRY=1
echo "=== download start $(date +%H:%M:%S) ==="
start=$(date +%s)
$PY - <<'PYEOF'
import time
import torch
from diffusers import StableDiffusionPipeline
t0 = time.time()
pipe = StableDiffusionPipeline.from_pretrained(
    "stable-diffusion-v1-5/stable-diffusion-v1-5",
    torch_dtype=torch.float16,
    token=None,
)
print("pipeline loaded in %.1f s" % (time.time() - t0), flush=True)
print("components:", type(pipe.vae).__name__, type(pipe.unet).__name__, type(pipe.text_encoder).__name__)
PYEOF
echo "download_seconds=$(( $(date +%s) - start ))"
du -sh /root/.cache/huggingface
echo DONE
