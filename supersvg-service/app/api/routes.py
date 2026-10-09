import io
import json
import re

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.api.schemas import HealthResponse, SuperSvgParams, VectorizeResponse
from app.core.config import settings
from app.services.supersvg_engine import (
    SuperSvgOptions,
    gpu_name,
    pydiffvg_ready,
    supersvg_engine,
)

router = APIRouter()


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
        from PIL import Image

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

    try:
        svg, elapsed_ms = supersvg_engine.vectorize(
            content,
            SuperSvgOptions(
                path_num=p.path_num,
                optimize_iter=p.optimize_iter,
                refine_paths_per_segment=p.refine_paths_per_segment,
                refine_batch_size=p.refine_batch_size,
                device=p.device,
            ),
            suffix=suffix,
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
