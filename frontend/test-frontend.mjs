import { parsePath, serializePath, extractEditPoints, updateEditPoint } from './src/lib/svg-path-parser.ts';
import { SHAPE_CATEGORIES } from './src/lib/shape-templates.ts';

const OK = (m) => console.log('  [OK] ' + m);
const NG = (m) => console.log('  [FAIL] ' + m);
const Sec = (m) => console.log('\n===== ' + m + ' =====');

Sec('1. svg-path-parser');

try {
  const d1 = 'M 10 10 L 50 50 C 60 60 80 80 100 100 Q 110 110 120 120 Z';
  const cmds = parsePath(d1);
  OK('1.1 parsePath: ' + cmds.length + ' commands');

  const d2 = serializePath(cmds);
  OK('1.2 serializePath: ' + d2.substring(0, 80));

  const pts = extractEditPoints(cmds);
  const anchors = pts.filter(p => p.type === 'anchor');
  const controls = pts.filter(p => p.type === 'control');
  OK('1.3 anchors=' + anchors.length + ' controls=' + controls.length);

  const updated = updateEditPoint(cmds, anchors[0].id, 999, 888);
  const d3 = serializePath(updated);
  OK('1.4 updateEditPoint: ' + d3.substring(0, 60));

  const dRel = 'm 10 10 l 20 20';
  const cmdsRel = parsePath(dRel);
  OK('1.5 relative m/l -> ' + JSON.stringify(cmdsRel[0]));

  const dHV = 'M 10 10 H 50 V 100';
  const cmdsHV = parsePath(dHV);
  OK('1.6 H/V -> ' + cmdsHV.map(c => c.type).join(','));
} catch (e) {
  NG('1.x exception: ' + e.message);
}

Sec('2. shape-templates');

let total = 0, failed = 0;
const tags = new Set();
for (const cat of SHAPE_CATEGORIES) {
  for (const shape of cat.shapes) {
    total++;
    try {
      const r1 = shape.generate(100, 100);
      const r2 = shape.generate(1, 1);
      const r3 = shape.generate(1000, 500);
      if (!r1.tag || !r1.attrs) throw new Error('missing tag/attrs');
      if (!r2.tag || !r3.tag) throw new Error('degenerate size failed');
      tags.add(r1.tag);
    } catch (e) {
      failed++;
      NG(shape.key + ': ' + e.message);
    }
  }
}
OK('2.1 total shapes=' + total + ' categories=' + SHAPE_CATEGORIES.length);
OK('2.2 unique tags: ' + Array.from(tags).join(', '));
OK('2.3 failed=' + failed);

Sec('3. per-shape tag');
for (const cat of SHAPE_CATEGORIES) {
  console.log('  [' + cat.name + ']');
  for (const shape of cat.shapes) {
    const r = shape.generate(1, 1);
    console.log('    ' + shape.key.padEnd(20) + ' -> ' + r.tag);
  }
}

console.log('\n===== done =====');
