// 用法: node seam_profile.js <原图> <svg> [svg2]
// 输出：在竖直分块边界 x=bx 附近若干列，渲染图与参考图的平均亮度 / 平均绝对误差，判断接缝是否为「白缝」。
const { Resvg } = require('@resvg/resvg-js');
const sharp = require('sharp');
const fs = require('fs');

async function rgbRaw(imgOrBuffer, w, h) {
  const { data } = await sharp(imgOrBuffer)
    .flatten({ background: '#ffffff' })
    .resize(w, h, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

async function renderSvg(svgPath, w, h) {
  const svg = fs.readFileSync(svgPath, 'utf8');
  const png = new Resvg(svg).render().asPng();
  return rgbRaw(png, w, h);
}

function probe(ref, ren, w, h, bx, by) {
  const cols = [];
  for (let x = bx - 4; x <= bx + 3; x++) {
    let lumR = 0, lumRef = 0, ae = 0, n = 0;
    for (let y = 0; y < h; y++) {
      if (Math.abs(y - by) < 16) continue;
      const i = (y * w + x) * 3;
      const a = (ren[i] + ren[i + 1] + ren[i + 2]) / 3;
      const b = (ref[i] + ref[i + 1] + ref[i + 2]) / 3;
      lumR += a; lumRef += b;
      ae += Math.abs(a - b);
      n++;
    }
    cols.push({ x, mean_rendered: +(lumR / n).toFixed(1), mean_ref: +(lumRef / n).toFixed(1), mean_abs_err: +(ae / n).toFixed(1) });
  }
  const rows = [];
  for (let y = by - 4; y <= by + 3; y++) {
    let lumR = 0, lumRef = 0, ae = 0, n = 0;
    for (let x = 0; x < w; x++) {
      if (Math.abs(x - bx) < 16) continue;
      const i = (y * w + x) * 3;
      const a = (ren[i] + ren[i + 1] + ren[i + 2]) / 3;
      const b = (ref[i] + ref[i + 1] + ref[i + 2]) / 3;
      lumR += a; lumRef += b;
      ae += Math.abs(a - b);
      n++;
    }
    rows.push({ y, mean_rendered: +(lumR / n).toFixed(1), mean_ref: +(lumRef / n).toFixed(1), mean_abs_err: +(ae / n).toFixed(1) });
  }
  return { cols_near_vertical_seam: cols, rows_near_horizontal_seam: rows };
}

async function main() {
  const [refPath, ...svgPaths] = process.argv.slice(2);
  const meta = await sharp(refPath).metadata();
  const w = meta.width, h = meta.height;
  const bx = Math.floor(w / 2), by = Math.floor(h / 2);
  const ref = await rgbRaw(refPath, w, h);
  const out = {};
  for (const p of svgPaths) {
    const ren = await renderSvg(p, w, h);
    out[p.split(/[\\/]/).pop()] = probe(ref, ren, w, h, bx, by);
  }
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
