from typing import ClassVar, Optional

from pydantic import BaseModel, Field, model_validator


class SuperSvgParams(BaseModel):
    """SuperSVG 推理参数（由前端 params JSON 传入）。"""

    path_num: int = Field(default=1000, ge=1, le=5000, description="目标 SVG 路径数")
    optimize_iter: int = Field(default=0, ge=0, le=200, description="渲染后的微调迭代次数")
    coarse_ratio: float = Field(
        default=1.0,
        ge=0.1,
        le=1.0,
        description="粗阶段使用的路径预算比例；<1 时给 refinement 预留路径",
    )
    refine_paths_per_segment: int = Field(default=8, ge=1, le=64)
    refine_batch_size: int = Field(default=64, ge=1, le=256)
    device: str = Field(default="cuda")
    # 分块增强：1=不分块，2=2×2，3=3×3。把 512 预算用在局部，等效分辨率翻倍
    tile: int = Field(default=1, ge=1, le=3, description="分块网格数")

    # 组合复杂度上限 = 精细档（path_num=5000, optimize_iter=100）的复杂度。
    # 防止「高路径数 × 高迭代」同时取极端值导致数小时的失控推理。
    MAX_COMPLEXITY: ClassVar[int] = 5000 * (1 + 100)

    @model_validator(mode="after")
    def _check_complexity(self) -> "SuperSvgParams":
        complexity = self.path_num * (1 + self.optimize_iter)
        if complexity > self.MAX_COMPLEXITY:
            raise ValueError(
                f"参数组合过于激进：path_num={self.path_num} × optimize_iter={self.optimize_iter}，"
                f"超出服务端复杂度上限（等价于精细档 5000 路径 / 100 迭代）"
            )
        return self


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
