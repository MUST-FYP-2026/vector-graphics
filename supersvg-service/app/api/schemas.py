from typing import Optional

from pydantic import BaseModel, Field


class SuperSvgParams(BaseModel):
    """SuperSVG 推理参数（由前端 params JSON 传入）。"""

    path_num: int = Field(default=1000, ge=1, le=5000, description="目标 SVG 路径数")
    optimize_iter: int = Field(default=0, ge=0, le=200, description="渲染后的微调迭代次数")
    refine_paths_per_segment: int = Field(default=8, ge=1, le=64)
    refine_batch_size: int = Field(default=64, ge=1, le=256)
    device: str = Field(default="cuda")


class VectorizeResponse(BaseModel):
    """与本机 vectorizer 服务保持完全一致的响应契约。

    这样 Java 端的 SupersvgClient 可以直接复用解析逻辑。
    """

    success: bool
    svg: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    elapsed_ms: Optional[int] = None
    message: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    gpu: Optional[str] = None
    pydiffvg: Optional[bool] = None
