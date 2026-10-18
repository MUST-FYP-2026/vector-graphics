import { parsePath, serializePath, extractEditPoints, updateEditPoint } from './src/lib/svg-path-parser.ts';

const OK = (m) => console.log('  [OK] ' + m);
const NG = (m) => console.log('  [FAIL] ' + m);
const Sec = (m) => console.log('\n===== ' + m + ' =====');

Sec('1. svg-path-parser (fixed: kind not type)');

try {
  const d1 = 'M 10 10 L 50 50 C 60 60 80 80 100 100 Q 110 110 120 120 Z';
  const cmds = parsePath(d1);
  OK('1.1 parsePath: ' + cmds.length + ' commands');

  const d2 = serializePath(cmds);
  OK('1.2 serializePath: ' + d2.substring(0, 80));

  const pts = extractEditPoints(cmds);
  const anchors = pts.filter(p => p.kind === 'anchor');
  const controls = pts.filter(p => p.kind === 'control');
  OK('1.3 anchors=' + anchors.length + ' controls=' + controls.length);
  console.log('       first anchor: ' + JSON.stringify(anchors[0]));

  const updated = updateEditPoint(cmds, anchors[0].id, 999, 888);
  const d3 = serializePath(updated);
  OK('1.4 updateEditPoint -> ' + d3.substring(0, 80));

  const dRel = 'm 10 10 l 20 20';
  const cmdsRel = parsePath(dRel);
  OK('1.5 relative m/l -> ' + JSON.stringify(cmdsRel[0]));

  const dHV = 'M 10 10 H 50 V 100';
  const cmdsHV = parsePath(dHV);
  OK('1.6 H/V -> ' + cmdsHV.map(c => c.type).join(','));
} catch (e) {
  NG('1.x exception: ' + e.message);
}

console.log('\n===== done =====');
