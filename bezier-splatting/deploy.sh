#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Bézier Splatting 云机部署脚本
# 功能: 创建独立 bs 环境 -> 装 torch 2.5.1+cu118 -> 装依赖 -> 编译 gsplat -> 验证
# 用法: bash deploy.sh [上传包根目录]
#       默认包根目录: /root/autodl-tmp/bs_deploy
#       包根目录结构:
#         bs_deploy/
#         ├── deploy.sh
#         ├── Bezier_splatting-main/   (论文源码)
#         └── gsplat/                  (gsplat 指定 commit 源码)
# ============================================================

ROOT="${1:-/root/autodl-tmp/bs_deploy}"
ENV_NAME="bs"
CONDA_BASE="${CONDA_BASE:-/root/miniconda3}"
CONDA="$CONDA_BASE/bin/conda"

log() { echo -e "\n\033[1;32m==>\033[0m $*"; }
warn() { echo -e "\033[1;33m[警告]\033[0m $*"; }
die() { echo -e "\033[1;31m[错误]\033[0m $*" >&2; exit 1; }

# ---------- 0. 前置检查 ----------
log "0. 前置检查"
[ -x "$CONDA" ] || die "找不到 conda: $CONDA"

if command -v nvcc >/dev/null 2>&1; then
  log "nvcc 已在 PATH: $(nvcc --version | grep -oP 'release \K[0-9.]+')"
else
  warn "nvcc 不在 PATH，尝试 /usr/local/cuda-11.8"
  export CUDA_HOME=/usr/local/cuda-11.8
  export PATH=/usr/local/cuda-11.8/bin:$PATH
  command -v nvcc >/dev/null 2>&1 || die "找不到 nvcc，请先确认 CUDA 11.8 已安装"
  log "已加载 nvcc: $(nvcc --version | grep -oP 'release \K[0-9.]+')"
fi

# 4090 D 是 sm_89，只编这一个架构，编译 gsplat 快很多
export TORCH_CUDA_ARCH_LIST="8.9"

# ---------- 1. 定位源码 ----------
log "1. 定位源码目录"
[ -d "$ROOT" ] || die "包根目录不存在: $ROOT"
SRC_DIR="$ROOT/Bezier_splatting-main"
GSPLAT_DIR="$ROOT/gsplat"
[ -d "$SRC_DIR" ] || die "找不到论文源码: $SRC_DIR"
[ -f "$SRC_DIR/environment.yml" ] || die "缺 environment.yml: $SRC_DIR/environment.yml"
[ -d "$GSPLAT_DIR" ] || die "找不到 gsplat 源码: $GSPLAT_DIR"
log "论文源码 : $SRC_DIR"
log "gsplat    : $GSPLAT_DIR"

# ---------- 2. 创建 conda 环境 ----------
log "2. 创建 conda 环境 '$ENV_NAME' (python 3.10)"
if $CONDA env list | grep -qE "/$ENV_NAME(\$| )"; then
  warn "环境 $ENV_NAME 已存在，跳过创建"
else
  $CONDA create -n "$ENV_NAME" python=3.10 -y
fi

source "$CONDA_BASE/etc/profile.d/conda.sh"
conda activate "$ENV_NAME"
log "当前 python: $(which python)"

# ---------- 3. 安装 torch ----------
log "3. 安装 torch 2.5.1+cu118 (含 torchvision/torchaudio)"
if python -c "import torch" 2>/dev/null; then
  warn "torch 已装，跳过: $(python -c 'import torch; print(torch.__version__)')"
else
  pip install torch==2.5.1+cu118 torchvision==0.20.1+cu118 torchaudio==2.5.1+cu118 \
      --extra-index-url https://download.pytorch.org/whl/cu118
fi

# ---------- 4. 安装其余依赖 ----------
log "4. 安装其余依赖（跳过 torch/gsplat/nvidia-*，避免与 torch wheel 冲突）"
grep -E '^[[:space:]]+- ' "$SRC_DIR/environment.yml" \
  | sed -E 's/^[[:space:]]+- //' \
  | grep -vE '^(torch|torchaudio|torchvision|gsplat|nvidia-|pip|defaults)' \
  > /tmp/bs_reqs.txt
log "依赖清单 (共 $(wc -l < /tmp/bs_reqs.txt) 项)"
pip install -r /tmp/bs_reqs.txt
pip install --upgrade setuptools wheel ninja

# ---------- 5. 编译 gsplat ----------
log "5. 编译 gsplat（源码安装，用当前 torch 编译）"
cd "$GSPLAT_DIR"
pip install . --no-build-isolation

# ---------- 6. 验证 ----------
log "6. 验证环境"
python - <<'PYEOF'
import sys, torch, numpy
print("python      :", sys.version.split()[0])
print("torch       :", torch.__version__)
print("cuda built  :", torch.version.cuda)
print("cuda avail  :", torch.cuda.is_available())
if torch.cuda.is_available():
    print("gpu         :", torch.cuda.get_device_name(0))
print("numpy       :", numpy.__version__)
try:
    import gsplat
    print("gsplat      : OK")
except Exception as e:
    print("gsplat      : FAIL ->", e)
    raise SystemExit(1)
PYEOF

log "部署完成。环境 '$ENV_NAME' 已就绪。"
echo "后续使用:"
echo "  conda activate $ENV_NAME"
echo "  cd $SRC_DIR"
echo "  python train_withsvg.py --data_name DIV2K_HR --image_name 00001.png -d <数据集路径> \\"
echo "      --model_name GaussianImage_Cholesky_svg --num_curves 512 --bezier_degree 4 --iterations 10000"
