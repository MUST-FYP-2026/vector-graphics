#!/bin/bash
# 下载 Stable Diffusion 1.5 权重到 word 环境的 HF 缓存（hf-mirror）
set -u
PY=/root/miniconda3/envs/word/bin/python
export HF_ENDPOINT=https://hf-mirror.com
export HF_HUB_DISABLE_TELEMETRY=1
export HF_HUB_ENABLE_HF_TRANSFER=0
echo "download start $(date +%H:%M:%S)"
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
print("vae:", type(pipe.vae).__name__, "unet:", type(pipe.unet).__name__,
      "text_encoder:", type(pipe.text_encoder).__name__)
print("scheduler:", type(pipe.scheduler).__name__)
PYEOF
echo "download_seconds=$(( $(date +%s) - start ))"
du -sh /root/.cache/huggingface 2>/dev/null
echo DONE
