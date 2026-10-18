const fs = require('fs');
const file = 'components/svg-canvas/draw-canvas.tsx';
let t = fs.readFileSync(file, 'utf8');

// ========== 1. 替换 handleDown 的 "lineHit 距离判断" 块：加 path 采样 ==========
const oldBlock = `        // 没直接命中时：检测是否靠近某条 line
        let lineHit: SVGGraphicsElement | null = null;
        if (!el) {
          const pt = screenToSvg(e.clientX, e.clientY);
          if (pt) {
            const allShapes = getAllShapes();
            let minDist = 12;
            for (const s of allShapes) {
              if (s.tagName.toLowerCase() !== 'line') continue;
              const x1 = parseFloat(s.getAttribute('x1') || '0');
              const y1 = parseFloat(s.getAttribute('y1') || '0');
              const x2 = parseFloat(s.getAttribute('x2') || '0');
              const y2 = parseFloat(s.getAttribute('y2') || '0');
              const dx = x2 - x1, dy = y2 - y1;
              const len2 = dx * dx + dy * dy;
              let t = len2 > 0 ? ((pt.x - x1) * dx + (pt.y - y1) * dy) / len2 : 0;
              if (t < 0) t = 0; if (t > 1) t = 1;
              const px = x1 + t * dx, py = y1 + t * dy;
              const d = Math.sqrt((pt.x - px) ** 2 + (pt.y - py) ** 2);
              if (d < minDist) { minDist = d; lineHit = s; }
            }
          }
        }`;

const newBlock = `        // 没直接命中时：检测是否靠近某条 line 或 path（用屏幕像素距离）
        let lineHit: SVGGraphicsElement | null = null;
        if (!el) {
          const allShapes = getAllShapes();
          const svgNS = svg;
          let minDist = 12; // 屏幕像素
          for (const s of allShapes) {
            const tag = s.tagName.toLowerCase();
            const ctm = (s as SVGGraphicsElement).getScreenCTM();
            if (!ctm) continue;
            if (tag === 'line') {
              const x1 = parseFloat(s.getAttribute('x1') || '0');
              const y1 = parseFloat(s.getAttribute('y1') || '0');
              const x2 = parseFloat(s.getAttribute('x2') || '0');
              const y2 = parseFloat(s.getAttribute('y2') || '0');
              const p1 = svgNS.createSVGPoint(); p1.x = x1; p1.y = y1;
              const sp1 = p1.matrixTransform(ctm);
              const p2 = svgNS.createSVGPoint(); p2.x = x2; p2.y = y2;
              const sp2 = p2.matrixTransform(ctm);
              const dx = sp2.x - sp1.x, dy = sp2.y - sp1.y;
              const len2 = dx * dx + dy * dy;
              let tt = len2 > 0 ? ((e.clientX - sp1.x) * dx + (e.clientY - sp1.y) * dy) / len2 : 0;
              if (tt < 0) tt = 0; if (tt > 1) tt = 1;
              const px = sp1.x + tt * dx, py = sp1.y + tt * dy;
              const d = Math.sqrt((e.clientX - px) ** 2 + (e.clientY - py) ** 2);
              if (d < minDist) { minDist = d; lineHit = s as SVGGraphicsElement; }
            } else if (tag === 'path') {
              const pathEl = s as SVGPathElement;
              let totalLen = 0;
              try { totalLen = pathEl.getTotalLength(); } catch { continue; }
              if (totalLen <= 0) continue;
              const steps = Math.min(200, Math.max(20, Math.floor(totalLen / 2)));
              for (let i = 0; i <= steps; i++) {
                let pt: DOMPoint;
                try { pt = pathEl.getPointAtLength((totalLen * i) / steps); } catch { continue; }
                const sp = svgNS.createSVGPoint(); sp.x = pt.x; sp.y = pt.y;
                const scr = sp.matrixTransform(ctm);
                const d = Math.sqrt((e.clientX - scr.x) ** 2 + (e.clientY - scr.y) ** 2);
                if (d < minDist) { minDist = d; lineHit = s as SVGGraphicsElement; }
              }
            }
          }
        }`;

if (t.includes(newBlock)) {
  console.log('SKIP 1: already patched');
} else if (t.includes(oldBlock)) {
  t = t.replace(oldBlock, newBlock);
  console.log('OK 1: path 采样距离判断');
} else {
  console.log('FAIL 1: 原 lineHit 块未匹配');
  process.exit(1);
}

// ========== 2. 缩放灵敏度 1.15 → 1.08 ==========
const oldFactor = `const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;`;
const newFactor = `const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;`;
if (t.includes(newFactor)) {
  console.log('SKIP 2: factor 已改');
} else if (t.includes(oldFactor)) {
  t = t.replace(oldFactor, newFactor);
  console.log('OK 2: factor 1.15 → 1.08');
} else {
  console.log('WARN 2: factor 未匹配，手工检查');
}

fs.writeFileSync(file, t, 'utf8');
console.log('DONE');
