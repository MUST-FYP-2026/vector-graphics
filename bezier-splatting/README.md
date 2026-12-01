# Bézier Splatting 复现脚本

针对论文 *Bézier Splatting for Fast and Differentiable Vector Graphics Rendering*
（NeurIPS 2025）的复现与评估脚本。源码在
`reference/Bézier Splatting/Bezier_splatting-main`，本目录是对其训练/评估/SVG
转换流程的**参数化封装**，不修改论文源码，跑在云端 GPU 的 `bs` conda 环境里。

## 一、部署后能做什么

Bézier Splatting 本质是「用一组贝塞尔曲线 + 可微高斯光栅化来拟合一张图」，
所以云端部署后可以做三件与论文一致的工作：

| 工作 | 脚本 | 产出 |
|---|---|---|
| 图像矢量化重建 | `vectorize.py` | 每张图的 `final.png` 渲染图 + `gaussian_model.pth.tar` 曲线参数 |
| 曲线参数转标准 SVG | `to_svg.py` | 可编辑的标准 XML SVG |
| 定量评估 | `evaluate.py` | PSNR / SSIM / LPIPS 指标表 |

这三件事组合起来就是论文的核心实验：**给定测试图，用固定曲线数拟合，然后
对比重建质量与耗时**。这也是它作为「第三个矢量化引擎」进入本项目平台、与
VTracer / SuperSVG 做公平对比的基础。

## 二、论文实验配置

论文训练脚本 `train.sh` 给了两套曲线配置：

| 配置 | 参数 |
|---|---|
| 闭曲线（默认） | `--num_curves 512 --bezier_degree 4 --iterations 10000` |
| 开曲线 | `--mode unclosed --lr 0.005 --bezier_degree 3 --iterations 15000` |

数据集用 kodak（24 张）与 DIV2K，评估指标为 PSNR / SSIM / LPIPS。

## 三、复现流程

数据集目录需满足论文约定 `<dataset>/<data_name>/xxx.png`（如
`/data/DIV2K_HR/00001.png`）。

```bash
# 1) 批量矢量化（闭曲线，512 条）
python vectorize.py \
    --src_dir /path/to/Bezier_splatting-main \
    --dataset /data --data_name DIV2K_HR \
    --num_curves 512 --mode closed \
    --results_dir ./results

# 2) 评估重建质量（渲染图 vs GT）
python evaluate.py --render_dir ./results --gt_dir /data/DIV2K_HR

# 3) 曲线参数转 SVG
python to_svg.py \
    --src_dir /path/to/Bezier_splatting-main \
    --checkpoint /path/to/gaussian_model.pth.tar \
    --image /data/DIV2K_HR/00001.png \
    --num_curves 512 --mode closed --bezier_degree 4 \
    --out_dir ./svg_out
```

## 四、脚本说明

- `vectorize.py`：遍历目录，逐张以子进程调用论文 `train_withsvg.py`，
  输出结构与论文一致（`output/bezier_splatting_<mode>_our_<num_curves>/...`），
  并把 `final.png` 汇总到 `--results_dir`，写 `vectorize_summary_*.json`。
- `evaluate.py`：按文件名配对渲染图与 GT，自实现 PSNR / SSIM，可选 LPIPS
  （`--lpips`，需 `pip install lpips`），输出 CSV + JSON。
- `to_svg.py`：加载 checkpoint，提取贝塞尔控制点与颜色，按深度排序后写 SVG。

## 五、注意事项（云机实测前必读）

1. 三个脚本都依赖 `gsplat`、`torch`、`skimage`、`pytorch_msssim` 等，请在论文
   `environment.yml` 建好的 `bs` 环境里运行；`vectorize.py` / `to_svg.py` 需要 GPU。
2. `train_withsvg.py` 的 `--data_name` 只识别论文内置分支（`DIV2K_HR` / `Kodak` /
   `Clipart2` / `DIV2K` 等），自定义数据集请沿用其中一种目录命名。
3. `to_svg.py` 的曲线分组按「每 3 控制点一段三次贝塞尔」处理；论文
   `svg_converter.py` 的注释（8 控制点）与实际初始化 shape 存在出入，若 SVG
   曲线错乱，请以实际 `_control_points.shape` 为准微调 `_pts_to_path`。
4. 复现目标是拿到「曲线数—质量」曲线与渲染耗时，作为与 VTracer / SuperSVG
   公平对比的第三组数据，验证「同等曲线预算下谁的重建质量更高」。
