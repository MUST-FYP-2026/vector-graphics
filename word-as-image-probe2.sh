#!/bin/bash
# 云机 Word-As-Image 环境准备探针 2
set -u
PY=/root/miniconda3/envs/svg/bin/python
echo "=== conda ==="
which conda || ls /root/miniconda3/bin/conda
/root/miniconda3/bin/conda env list
echo "=== svg env versions ==="
$PY - <<'PY'
import importlib.metadata as md
for p in ["torch","torchvision","numpy","huggingface_hub","tokenizers","transformers","diffusers","safetensors","pillow","scipy"]:
    try: print(f"{p:18s}", md.version(p))
    except Exception as e: print(f"{p:18s}", "MISSING")
PY
echo "=== model availability on hf-mirror ==="
for m in "stable-diffusion-v1-5/stable-diffusion-v1-5" "runwayml/stable-diffusion-v1-5"; do
  code=$(timeout 10 curl -s -o /dev/null -w '%{http_code}' "https://hf-mirror.com/api/models/$m")
  echo "$m -> $code"
done
echo "=== torchvision in svg ==="
$PY -c "import torchvision; print('torchvision', torchvision.__version__)" 2>&1 | tail -1
echo DONE
