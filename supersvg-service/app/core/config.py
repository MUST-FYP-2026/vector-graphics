from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """SuperSVG 服务配置（运行在 AutoDL GPU 实例上）。

    所有字段都可用环境变量覆盖，例如：
        SUPERSVG_HOME=/root/autodl-tmp/SVG/SuperSVG-master
    """

    app_name: str = "SuperSVG Service"
    debug: bool = False

    host: str = "127.0.0.1"
    port: int = 8002

    max_upload_size: int = 10 * 1024 * 1024
    allowed_formats: set = {"PNG", "JPEG", "JPG", "WEBP"}

    base_dir: Path = Path(__file__).resolve().parent.parent.parent
    temp_dir: Path = base_dir / "tmp"
    output_dir: Path = base_dir / "outputs"

    # ---- SuperSVG 推理相关 ----
    # SuperSVG 源码根目录（内含 inference.py 和 weights/）
    supersvg_home: Path = Path("/root/autodl-tmp/SVG/SuperSVG-master")
    # 运行推理用的 python（必须是装了 pydiffvg 的 conda 环境）
    python_bin: str = "python"
    device: str = "cuda"
    path_num: int = 1000
    optimize_iter: int = 0
    refine_paths_per_segment: int = 8
    refine_batch_size: int = 64
    ckpt_dir: str = "weights"
    hf_repo_id: str = "JTUplayer/SuperSVG"
    # 单张图推理超时上限（秒）。高精细档（path_num=5000 + optimize_iter=100）耗时可达 30 分钟以上；
    # 实际子进程会按参数动态估算超时（见 _estimate_timeout），此处仅为安全上限
    infer_timeout_s: int = 3600

    # ---- 速度 / 质量限制项 ----
    # 输入图片最大边长（px）。超过则等比缩放到该值再推理：SVG 是矢量结果，
    # 缩小的位图输入不会损失输出矢量精度，但能显著降低耗时（超大图是慢的头号原因）
    max_input_side: int = 2048
    # 并发推理数上限。GPU 单卡通常只能串行，超过则排队等待，避免多请求同时打爆显存
    max_concurrent_infer: int = 1
    # 动态超时的下限（秒）：低参数档即便估算值更小，也至少给这么多时间
    min_infer_timeout_s: int = 600

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def ensure_dirs(self) -> None:
        self.temp_dir.mkdir(parents=True, exist_ok=True)
        self.output_dir.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_dirs()
