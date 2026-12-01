// 用法: node metrics512.js <原图> <svg1> ...
// 统一的「512 渲染口径」：所有 SVG（无论声明尺寸）都用 resvg 按 512 宽渲染，再放大到原图尺寸算 MSE/PSNR。
// 目的：把「原生矢量渲染 vs 512 栅格放大」的清晰度差异抹平，只比较内容差异。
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

async function main() {
  const [refPath, ...svgPaths] = process.argv.slice(2);
  const meta = await sharp(refPath).metadata();
  const w = meta.width, h = meta.height;
  const ref = await rgbRaw(refPath, w, h);
  const out = {};
  for (const p of svgPaths) {
    const svg = fs.readFileSync(p, 'utf8');
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 512 } });
    const png = resvg.render().asPng();
    const ren = await rgbRaw(png, w, h);
    const n = w * h * 3;
    let se = 0;
    for (let i = 0; i < n; i++) {
      const d = ref[i] - ren[i];
      se += d * d;
    }
    const mse = se / n;
    out[p.split(/[\\/]/).pop()] = { mse: +mse.toFixed(2), psnr: +(10 * Math.log10((255 * 255) / mse)).toFixed(2) };
  }
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
