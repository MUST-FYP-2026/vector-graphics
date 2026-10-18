import shutil
import subprocess
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

from app.core.config import settings


@dataclass
class SuperSvgOptions:
    path_num: int = 1000
    optimize_iter: int = 0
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

        start = time.time()
        try:
            proc = subprocess.run(
                cmd,
                cwd=str(settings.supersvg_home),
                capture_output=True,
                text=True,
                timeout=settings.infer_timeout_s,
            )
        except subprocess.TimeoutExpired:
            shutil.rmtree(work_dir, ignore_errors=True)
            raise RuntimeError(f"SuperSVG 推理超时（>{settings.infer_timeout_s}s）")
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
