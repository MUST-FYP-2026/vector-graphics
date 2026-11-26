// 用法: node metrics.js <原图> <svg文件> [结果json输出路径]
// 将 SVG 栅格化到原图尺寸（白底合成），计算与参考图的 MSE / PSNR（RGB 三通道均值）。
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
  const resvg = new Resvg(svg); // 默认按 SVG 声明尺寸渲染
  const png = resvg.render().asPng();
  return rgbRaw(png, w, h);
}

async function main() {
  const [refPath, svgPath, outJson] = process.argv.slice(2);
  const meta = await sharp(refPath).metadata();
  const w = meta.width;
  const h = meta.height;

  const ref = await rgbRaw(refPath, w, h);
  const ren = await renderSvg(svgPath, w, h);

  const n = w * h * 3;
  let se = 0;
  for (let i = 0; i < n; i++) {
    const d = ref[i] - ren[i];
    se += d * d;
  }
  const mse = se / n;
  const psnr = mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);

  const result = { width: w, height: h, mse: Number(mse.toFixed(4)), psnr: Number(psnr.toFixed(2)) };
  console.log(JSON.stringify(result));
  if (outJson) fs.writeFileSync(outJson, JSON.stringify(result));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
