import shutil
import subprocess
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple

from app.core.config import settings


@dataclass
class SuperSvgOptions:
    path_num: int = 1000
    optimize_iter: int = 0
    coarse_ratio: float = 1.0
    refine_paths_per_segment: int = 8
    refine_batch_size: int = 64
    device: str = "cuda"


class SuperSvgEngine:
    """调用 SuperSVG 官方 inference.py 做矢量化。

    inference.py 会把结果写到 ``--output_dir/<输入文件名去扩展名>.svg``，
    所以这里用「临时目录 + 子进程 + 读回 SVG」的方式对接，
    不需要改动论文源码。
    """

    name = "supersvg"

    def _estimate_timeout(self, options: SuperSvgOptions) -> int:
        """根据参数动态估算子进程超时，避免低档位也等满 3600s 才反馈失败。

        粗略模型：路径数是主耗时因子（每 1000 路径约 300s），
        微调迭代每次约 10s；再乘 2x 安全余量，并夹在
        [min_infer_timeout_s, infer_timeout_s] 之间。
        """
        est = 120 + (options.path_num / 1000) * 300 + options.optimize_iter * 10
        timeout = int(est * 2)
        return max(settings.min_infer_timeout_s, min(timeout, settings.infer_timeout_s))

    def vectorize(
        self,
        image_bytes: bytes,
        options: SuperSvgOptions,
        suffix: str = ".png",
    ) -> Tuple[str, int]:
        work_id = uuid.uuid4().hex
        work_dir: Path = settings.temp_dir / work_id
        out_dir = work_dir / "out"
        out_dir.mkdir(parents=True, exist_ok=True)

        src = work_dir / ("input" + suffix)
        src.write_bytes(image_bytes)

        cmd = [
            settings.python_bin,
            "inference.py",
            "--input_path", str(src),
            "--output_dir", str(out_dir),
            "--device", options.device,
            "--path_num", str(options.path_num),
            "--optimize_iter", str(options.optimize_iter),
            "--refine_paths_per_segment", str(options.refine_paths_per_segment),
            "--refine_batch_size", str(options.refine_batch_size),
            "--ckpt_dir", settings.ckpt_dir,
            "--hf_repo_id", settings.hf_repo_id,
        ]
        # E11: keep default 1.0 compatible with the original inference.py.
        # Only pass the flag when a real coarse/refine split is requested.
        if options.coarse_ratio < 1.0:
            cmd.extend(["--coarse_ratio", str(options.coarse_ratio)])

        timeout = self._estimate_timeout(options)
        start = time.time()
        try:
            proc = subprocess.run(
                cmd,
                cwd=str(settings.supersvg_home),
                capture_output=True,
                text=True,
                timeout=timeout,
            )
        except subprocess.TimeoutExpired:
            shutil.rmtree(work_dir, ignore_errors=True)
            raise RuntimeError(f"SuperSVG 推理超时（>{timeout}s）")
        except FileNotFoundError:
            shutil.rmtree(work_dir, ignore_errors=True)
            raise RuntimeError(
                f"找不到解释器或源码目录：python={settings.python_bin} "
                f"cwd={settings.supersvg_home}"
            )

        if proc.returncode != 0:
            tail = (proc.stderr or proc.stdout or "")[-2000:]
            shutil.rmtree(work_dir, ignore_errors=True)
            raise RuntimeError(f"SuperSVG 推理失败(exit={proc.returncode})：{tail}")

        svgs = sorted(out_dir.glob("*.svg"))
        if not svgs:
            shutil.rmtree(work_dir, ignore_errors=True)
            raise RuntimeError("SuperSVG 未生成 SVG 文件")

        svg_text = svgs[0].read_text(encoding="utf-8", errors="replace")
        shutil.rmtree(work_dir, ignore_errors=True)

        elapsed_ms = int((time.time() - start) * 1000)
        return svg_text, elapsed_ms

    def vectorize_tiled(
        self,
        image_bytes: bytes,
        options: SuperSvgOptions,
        grid: int,
        suffix: str = ".png",
    ) -> Tuple[str, int]:
        """分块增强：切成 grid×grid 块，每块均分路径预算独立推理，再合并。

        每块输出都是 512×512 坐标系，合并时读各块 viewBox 做自适应映射，
        不硬编码 512，因此对 inference.py 的坐标输出更健壮。
        """
        from app.services.tiling import merge_tiles, split_into_tiles

        tiles, canvas_size = split_into_tiles(image_bytes, grid)

        # 均分路径预算：保证总路径数与不分块时一致，便于公平对比
        per_tile_path = max(1, options.path_num // (grid * grid))
        tile_options = SuperSvgOptions(
            path_num=per_tile_path,
            optimize_iter=options.optimize_iter,
            coarse_ratio=options.coarse_ratio,
            refine_paths_per_segment=options.refine_paths_per_segment,
            refine_batch_size=options.refine_batch_size,
            device=options.device,
        )

        start = time.time()
        svgs: List[str] = []
        for tile in tiles:
            svg, _ = self.vectorize(tile.image_bytes, tile_options, suffix=".png")
            svgs.append(svg)

        merged = merge_tiles(tiles, svgs, canvas_size)
        elapsed_ms = int((time.time() - start) * 1000)
        return merged, elapsed_ms


def gpu_name() -> Optional[str]:
    try:
        import torch

        if torch.cuda.is_available():
            return torch.cuda.get_device_name(0)
    except Exception:
        pass
    return None


def pydiffvg_ready() -> Optional[bool]:
    try:
        import pydiffvg  # noqa: F401

        return True
    except Exception:
        return False


supersvg_engine = SuperSvgEngine()
