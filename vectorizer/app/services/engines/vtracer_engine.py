import io
import cv2
import vtracer
from PIL import Image, ImageEnhance
import numpy as np
from app.services.preprocessor import preprocess_image

from app.services.engines.base import VectorizerEngine, VectorizeOptions


class VTracerEngine(VectorizerEngine):

    # 最大输入图片尺寸（长边），超过则自动缩小
    # 大图会显著拖慢 VTracer，限制尺寸保证响应时间
    MAX_IMAGE_SIZE = 2000

    @property
    def name(self) -> str:
        return "vtracer"

    def vectorize(self, image_bytes: bytes, options: VectorizeOptions) -> str:
        img = Image.open(io.BytesIO(image_bytes))
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA")

        # 限制最大尺寸，防止大图拖慢处理
        w, h = img.size
        max_side = max(w, h)
        if max_side > self.MAX_IMAGE_SIZE:
            ratio = self.MAX_IMAGE_SIZE / max_side
            new_w = int(w * ratio)
            new_h = int(h * ratio)
            img = img.resize((new_w, new_h), Image.LANCZOS)

        # 饱和度增强已移除（交给预处理和 VTracer 原生处理）

        # ========== 高级预处理 ==========
        # 只有开启预处理时，才进行 OpenCV 格式转换，否则 0 延迟直通
        if getattr(options, 'use_preprocess', False):
            cv_img = np.array(img)
            if cv_img.shape[2] == 4:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGBA2BGRA)
            else:
                cv_img = cv2.cvtColor(cv_img, cv2.COLOR_RGB2BGR)

            cv_img = preprocess_image(cv_img, color_precision=options.color_precision)
            img = Image.fromarray(cv2.cvtColor(cv_img, cv2.COLOR_BGR2RGB))
        # ===============================

        buf = io.BytesIO()
        img.save(buf, format="PNG")
        png_bytes = buf.getvalue()

        svg_str = vtracer.convert_raw_image_to_svg(
            png_bytes,
            colormode=options.colormode,
            hierarchical=options.hierarchical,
            mode=options.mode,
            filter_speckle=options.filter_speckle,
            color_precision=options.color_precision,
            layer_difference=options.layer_difference,
            corner_threshold=options.corner_threshold,
            length_threshold=options.length_threshold,
            max_iterations=options.max_iterations,
            splice_threshold=options.splice_threshold,
            path_precision=options.path_precision,
        )
        return svg_str
