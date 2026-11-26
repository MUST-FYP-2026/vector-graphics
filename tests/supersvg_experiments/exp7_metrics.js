// 用法: node exp7_metrics.js <原图> <svg1> <svg2> ...
// 对每个 SVG 同时算两套口径：
//   declared —— 按 SVG 声明尺寸渲染（整图 SuperSVG 为 512，会被位图放大到原图尺寸）
//   fair     —— 按原图宽度直接矢量渲染（推荐主口径）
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

function msePsnr(ref, ren) {
  let se = 0;
  for (let i = 0; i < ref.length; i++) {
    const d = ref[i] - ren[i];
    se += d * d;
  }
  const mse = se / ref.length;
  return { mse: +mse.toFixed(2), psnr: +(10 * Math.log10((255 * 255) / mse)).toFixed(2) };
}

async function main() {
  const [refPath, ...svgPaths] = process.argv.slice(2);
  const meta = await sharp(refPath).metadata();
  const w = meta.width, h = meta.height;
  const ref = await rgbRaw(refPath, w, h);
  const out = {};
  for (const p of svgPaths) {
    const svg = fs.readFileSync(p, 'utf8');
    let declared = null, fair = null;
    try {
      const png = new Resvg(svg).render().asPng();
      declared = msePsnr(ref, await rgbRaw(png, w, h));
    } catch (e) {
      declared = { error: String(e).slice(0, 120) };
    }
    try {
      const png = new Resvg(svg, { fitTo: { mode: 'width', value: w } }).render().asPng();
      fair = msePsnr(ref, await rgbRaw(png, w, h));
    } catch (e) {
      fair = { error: String(e).slice(0, 120) };
    }
    out[p.split(/[\\/]/).pop()] = { declared, fair };
  }
  console.log(JSON.stringify({ width: w, height: h, svgs: out }));
}

main().catch((e) => { console.error(e); process.exit(1); });
