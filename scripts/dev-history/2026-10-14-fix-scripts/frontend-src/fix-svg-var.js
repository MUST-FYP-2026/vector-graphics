const fs = require('fs');
const file = 'components/svg-canvas/draw-canvas.tsx';
let t = fs.readFileSync(file, 'utf8');

const old = `        if (!el) {
          const allShapes = getAllShapes();
          const svgNS = svg;
          let minDist = 12; // 屏幕像素`;

const neu = `        if (!el) {
          const allShapes = getAllShapes();
          const svgEl = getSvg();
          if (!svgEl) return;
          let minDist = 12; // 屏幕像素`;

if (t.includes(neu)) {
  console.log('SKIP: already patched');
  process.exit(0);
}
if (!t.includes(old)) {
  console.log('FAIL: anchor not found');
  process.exit(1);
}
t = t.replace(old, neu);

// 把后面所有 svgNS. 替换为 svgEl.
t = t.replace(/svgNS\.createSVGPoint\(\)/g, 'svgEl.createSVGPoint()');

fs.writeFileSync(file, t, 'utf8');
console.log('OK: svg -> svgEl (getSvg())');
