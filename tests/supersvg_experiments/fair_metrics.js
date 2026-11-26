// 用法: node fair_metrics.js <原图> <svg1> <svg2> ...
// 公平评测：所有 SVG 都用 resvg 直接按「原图宽度」做矢量渲染（而不是先渲染成声明的 512 再位图放大），
// 再与参考图逐像素算 MSE / PSNR。用于排除「t1(512) 被位图放大、t2(原生尺寸)」的口径差异。
const { Resvg } = require('@resvg/resvg-js');
const sharp = require('sharp');

async function rgbRaw(imgOrBuffer, w, h) {
  const { data } = await sharp(imgOrBuffer)
    .flatten({ background: '#ffffff' })
    .resize(w, h, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

async function renderNative(svgPath, w, h) {
  const fs = require('fs');
  const svg = fs.readFileSync(svgPath, 'utf8');
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: w } });
  const png = resvg.render().asPng();
  return rgbRaw(png, w, h);
}

async function main() {
  const [refPath, ...svgPaths] = process.argv.slice(2);
  const meta = await sharp(refPath).metadata();
  const w = meta.width, h = meta.height;
  const ref = await rgbRaw(refPath, w, h);
  const out = {};
  for (const p of svgPaths) {
    const ren = await renderNative(p, w, h);
    const n = w * h * 3;
    let se = 0;
    for (let i = 0; i < n; i++) {
      const d = ref[i] - ren[i];
      se += d * d;
    }
    const mse = se / n;
    out[p.split(/[\\/]/).pop()] = {
      mse: +mse.toFixed(2),
      psnr: +(10 * Math.log10((255 * 255) / mse)).toFixed(2),
    };
  }
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
