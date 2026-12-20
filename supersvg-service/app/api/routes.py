import asyncio
import io
import json
import re
from typing import Tuple

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from PIL import Image

from app.api.schemas import HealthResponse, SuperSvgParams, VectorizeResponse
from app.core.config import settings
from app.services.supersvg_engine import (
    SuperSvgOptions,
    gpu_name,
    pydiffvg_ready,
    supersvg_engine,
)

def _to_thread(func, *args):
    """Python 3.8 兼容的 asyncio.to_thread 等价实现。

    云机 svg conda 环境为 Python 3.8（pydiffvg 按 3.8 编译），
    asyncio.to_thread 需要 3.9+，这里用 run_in_executor 兜底。
    """
    import functools

    loop = asyncio.get_running_loop()
    return loop.run_in_executor(None, functools.partial(func, *args))


router = APIRouter()

# 全局推理信号量：限制 GPU 并发推理数，避免多请求同时打爆显存（默认 1，串行排队）
_infer_semaphore: "asyncio.Semaphore | None" = None


def _get_semaphore() -> asyncio.Semaphore:
    global _infer_semaphore
    if _infer_semaphore is None:
        _infer_semaphore = asyncio.Semaphore(settings.max_concurrent_infer)
    return _infer_semaphore


def _maybe_downscale(content: bytes, fmt: str, suffix: str) -> Tuple[bytes, str]:
    """速度优化：超大图片等比缩放到 max_input_side。

    SuperSVG 推理耗时与输入分辨率强相关，超大图（如 4K/8K）会慢数倍。
    SVG 是矢量结果，缩小的位图输入不损失输出矢量精度，因此统一缩到上限后
    转成 PNG 无损写回（避免 JPEG 二次有损压缩）。
    """
    with Image.open(io.BytesIO(content)) as im:
        w, h = im.size
        if max(w, h) <= settings.max_input_side:
            return content, suffix
        scale = settings.max_input_side / max(w, h)
        new_size = (max(1, round(w * scale)), max(1, round(h * scale)))
        resized = im.resize(new_size, Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        resized.save(buf, format="PNG")
        return buf.getvalue(), ".png"


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """健康检查。

    本机后端可用它判断「云机有没有开机 / GPU 是否就绪」。
    """
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version="0.1.0",
        gpu=gpu_name(),
        pydiffvg=pydiffvg_ready(),
    )


@router.post("/vectorize", response_model=VectorizeResponse)
async def vectorize(
    file: UploadFile = File(...),
    params: str = Form(default="{}"),
) -> VectorizeResponse:
    content = await file.read()

    if not content:
        raise HTTPException(status_code=400, detail="上传文件为空")
    if len(content) > settings.max_upload_size:
        raise HTTPException(
            status_code=413,
            detail="文件过大，最大 " + str(settings.max_upload_size // 1024 // 1024) + " MB",
        )

    try:
        img = Image.open(io.BytesIO(content))
        img.verify()
        fmt = (img.format or "").upper()
    except Exception:
        raise HTTPException(status_code=400, detail="无效的图片文件")

    if fmt not in settings.allowed_formats:
        raise HTTPException(
            status_code=400,
            detail="不支持的格式：" + fmt + "，仅支持 PNG / JPG / WebP",
        )

    try:
        raw = json.loads(params) if params else {}
        p = SuperSvgParams(**raw)
    except Exception as e:
        raise HTTPException(status_code=400, detail="参数错误：" + str(e))

    suffix = ".jpg" if fmt == "JPEG" else "." + fmt.lower()

    options = SuperSvgOptions(
        path_num=p.path_num,
        optimize_iter=p.optimize_iter,
        coarse_ratio=p.coarse_ratio,
        refine_paths_per_segment=p.refine_paths_per_segment,
        refine_batch_size=p.refine_batch_size,
        device=p.device,
    )
    try:
        async with _get_semaphore():
            # 推理是同步阻塞（subprocess），放到线程池避免阻塞事件循环
            if p.tile > 1:
                # 分块增强：不缩原图，切块后用满每块 512 预算
                svg, elapsed_ms = await _to_thread(
                    supersvg_engine.vectorize_tiled, content, options, p.tile, suffix
                )
            else:
                # 速度限制：超大图等比缩放到服务端上限，显著降低推理耗时
                content, suffix = _maybe_downscale(content, fmt, suffix)
                svg, elapsed_ms = await _to_thread(
                    supersvg_engine.vectorize, content, options, suffix
                )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail="矢量化失败：" + str(e))

    width = height = None
    m = re.search(r'width="(\d+)"', svg)
    if m:
        width = int(m.group(1))
    m = re.search(r'height="(\d+)"', svg)
    if m:
        height = int(m.group(1))

    return VectorizeResponse(
        success=True,
        svg=svg,
        width=width,
        height=height,
        elapsed_ms=elapsed_ms,
    )
