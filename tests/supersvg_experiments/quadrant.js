// 用法: node quadrant.js <原图> <svg1> <svg2> ...
// 作用: 把误差按「象限 / 接缝带 / 象限内部」拆开，定位分块误差来源。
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

function stats(ref, ren, w, h, pred) {
  let se = 0, n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!pred(x, y)) continue;
      const i = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) {
        const d = ref[i + c] - ren[i + c];
        se += d * d;
        n++;
      }
    }
  }
  const mse = se / n;
  return { n_px: n / 3, mse: +mse.toFixed(2), psnr: +(10 * Math.log10((255 * 255) / mse)).toFixed(2) };
}

async function main() {
  const [refPath, ...svgPaths] = process.argv.slice(2);
  const meta = await sharp(refPath).metadata();
  const w = meta.width, h = meta.height;
  const bx = Math.floor(w / 2), by = Math.floor(h / 2);

  const near = (x, y, band) => Math.abs(x - bx) < band || Math.abs(y - by) < band;
  const inQ = (x, y, qx, qy, band) =>
    (qx === 0 ? x < bx : x >= bx) && (qy === 0 ? y < by : y >= by) && !near(x, y, band);

  const ref = await rgbRaw(refPath, w, h);
  const regions = {
    overall: () => true,
    'seam_band_2px': (x, y) => near(x, y, 2),
    'seam_band_6px': (x, y) => near(x, y, 6),
    'seam_band_12px': (x, y) => near(x, y, 12),
    'Q_tl_interior': (x, y) => inQ(x, y, 0, 0, 12),
    'Q_tr_interior': (x, y) => inQ(x, y, 1, 0, 12),
    'Q_bl_interior': (x, y) => inQ(x, y, 0, 1, 12),
    'Q_br_interior': (x, y) => inQ(x, y, 1, 1, 12),
    'interior_all': (x, y) => !near(x, y, 12),
  };

  const out = { image: refPath.split(/[\\/]/).pop(), width: w, height: h, svgs: {} };
  for (const svgPath of svgPaths) {
    const ren = await renderSvg(svgPath, w, h);
    const res = {};
    for (const [name, pred] of Object.entries(regions)) res[name] = stats(ref, ren, w, h, pred);
    out.svgs[svgPath.split(/[\\/]/).pop()] = res;
  }
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
