#!/bin/bash
# 对 Word-As-Image 代码做最小适配（不改算法）：
# 1) SD 模型换到 hf-mirror 上可用的 SD1.5 仓库
# 2) diffusers 新版的 from_pretrained 参数 use_auth_token -> token
set -eu
cd /root/autodl-tmp/word
cp -n code/config/base.yaml code/config/base.yaml.bak
sed -i 's#model: "runwayml/stable-diffusion-v1-5"#model: "stable-diffusion-v1-5/stable-diffusion-v1-5"#' code/config/base.yaml
cp -n code/losses.py code/losses.py.bak
sed -i 's/use_auth_token=cfg.token/token=(cfg.token or None)/' code/losses.py
echo "=== base.yaml diffusion ==="
grep -A2 'diffusion:' code/config/base.yaml | head -4
echo "=== losses.py pipeline line ==="
grep -n 'from_pretrained' code/losses.py | head -3
echo PATCH_DONE
