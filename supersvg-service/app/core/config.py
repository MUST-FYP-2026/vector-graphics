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
    # 单张图推理超时（秒）。高精细档（path_num=5000 + optimize_iter=100）耗时可达 30 分钟以上
    infer_timeout_s: int = 3600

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
