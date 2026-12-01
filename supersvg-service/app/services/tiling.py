"""SuperSVG 分块增强（Tile-based）：把大图切成 N×N 块，每块独立推理后合并。

背景：SuperSVG 内部固定 ``RENDER_WIDTH = 512``，任何输入都会压到 512×512 处理，
大图细节在缩放那一刻就丢了。分块的思路是把 512 的「预算」用在局部，
等效分辨率提升 N 倍（2×2 → 等效 1024，3×3 → 等效 1536）。

几何约定（关键）：
- 每块保持宽高比 fit 到 512×512 框内、居中、四周补白边；
- 因此无论 ``inference.py`` 内部如何 resize，输出 SVG 的内容都落在
  ``(offset_x, offset_y)`` 起、大小为 ``(content_w, content_h)`` 的居中区域；
- 合并时用 ``<g transform="translate(bx,by) scale(s) translate(-ox,-oy)">``
  把每块内容映射回它在原图中的位置。
"""

import io
import re
from dataclasses import dataclass
from typing import List, Optional, Tuple

from PIL import Image

# 与 SuperSVG 的 RENDER_WIDTH 对齐
TILE_CANVAS = 512
# 白底：白色区域 SuperSVG 基本不会生成路径，pad 区域贡献的噪声最小
PAD_COLOR = (255, 255, 255)


@dataclass
class Tile:
    """一块待推理的图 + 它在原图中的几何位置。"""

    image_bytes: bytes  # pad 成 512×512 后的 PNG
    bx: int  # 该块在原图坐标系中的左上 x
    by: int  # 该块在原图坐标系中的左上 y
    bw: int  # 该块在原图中的宽
    bh: int  # 该块在原图中的高
    content_w: int  # 内容 fit 到 512 框内后的宽
    content_h: int  # 内容 fit 到 512 框内后的高
    offset_x: int  # 内容在 512 框内的水平偏移（左侧白边宽度）
    offset_y: int  # 内容在 512 框内的垂直偏移（上侧白边宽度）


def split_into_tiles(
    image_bytes: bytes, grid: int
) -> Tuple[List[Tile], Tuple[int, int]]:
    """把图片切成 ``grid × grid`` 块，返回块列表与原图尺寸 ``(W, H)``。"""
    if grid < 1:
        raise ValueError("grid 必须 >= 1")

    with Image.open(io.BytesIO(image_bytes)) as im:
        im = im.convert("RGB")  # 统一 RGB，避免 P/LA 等模式导致保存报错
        w, h = im.size

        tiles: List[Tile] = []
        for row in range(grid):
            for col in range(grid):
                x0 = col * w // grid
                y0 = row * h // grid
                x1 = (col + 1) * w // grid if col < grid - 1 else w
                y1 = (row + 1) * h // grid if row < grid - 1 else h
                bw, bh = x1 - x0, y1 - y0

                crop = im.crop((x0, y0, x1, y1))
                scale = TILE_CANVAS / max(bw, bh)
                cw = max(1, round(bw * scale))
                ch = max(1, round(bh * scale))
                resized = crop.resize((cw, ch), Image.Resampling.LANCZOS)

                canvas = Image.new("RGB", (TILE_CANVAS, TILE_CANVAS), PAD_COLOR)
                ox = (TILE_CANVAS - cw) // 2
                oy = (TILE_CANVAS - ch) // 2
                canvas.paste(resized, (ox, oy))

                buf = io.BytesIO()
                canvas.save(buf, format="PNG")
                tiles.append(Tile(buf.getvalue(), x0, y0, bw, bh, cw, ch, ox, oy))

        return tiles, (w, h)


def _svg_viewbox(svg: str) -> Optional[Tuple[float, float, float, float]]:
    """读取 SVG 的 viewBox，无 viewBox 时用 width/height 兜底。"""
    m = re.search(
        r'viewBox="([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)"', svg
    )
    if m:
        return tuple(float(x) for x in m.groups())
    mw = re.search(r'width="([-\d.eE+]+)"', svg)
    mh = re.search(r'height="([-\d.eE+]+)"', svg)
    if mw and mh:
        return (0.0, 0.0, float(mw.group(1)), float(mh.group(1)))
    return None


def _extract_inner(svg: str) -> str:
    """提取 ``<svg>`` 标签内的所有内容（去掉外层 svg 壳）。"""
    m = re.search(r"<svg\b[^>]*>(.*)</svg>", svg, re.DOTALL)
    return m.group(1).strip() if m else svg


def _fmt(v: float) -> str:
    """格式化数值：整数去掉小数，避免 ``-0.0`` 这类不优雅输出。"""
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return f"{v:.10g}"


def merge_tiles(
    tiles: List[Tile], tile_svgs: List[str], canvas_size: Tuple[int, int]
) -> str:
    """把各块的 SVG 用 ``<g transform>`` 合并回一张原图尺寸的 SVG。"""
    if len(tiles) != len(tile_svgs):
        raise ValueError(f"tiles 与 svgs 数量不一致：{len(tiles)} vs {len(tile_svgs)}")

    w, h = canvas_size
    groups: List[str] = []
    for tile, svg in zip(tiles, tile_svgs):
        inner = _extract_inner(svg)
        vb = _svg_viewbox(svg)
        if vb is None:
            vw = vh = float(TILE_CANVAS)
        else:
            vw, vh = vb[2] - vb[0], vb[3] - vb[1]

        # 内容在输出 SVG 中的尺寸/偏移：按 viewBox 相对 512 的比例换算
        kx = vw / TILE_CANVAS
        ky = vh / TILE_CANVAS
        cw_out = tile.content_w * kx
        ch_out = tile.content_h * ky
        ox_out = tile.offset_x * kx
        oy_out = tile.offset_y * ky

        # 等比缩放因子（保持宽高比，cw_out/ch_out 与 bw/bh 成比例）
        sx = tile.bw / cw_out
        sy = tile.bh / ch_out

        transform = (
            f"translate({_fmt(tile.bx)},{_fmt(tile.by)}) "
            f"scale({_fmt(sx)},{_fmt(sy)}) "
            f"translate({_fmt(-ox_out)},{_fmt(-oy_out)})"
        )
        groups.append(f'<g transform="{transform}">{inner}</g>')

    body = "\n".join(groups)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n{body}\n</svg>'
    )
