const fs = require('fs');
const file = 'app/community/page.tsx';
let text = fs.readFileSync(file, 'utf8');

const oldLine = '  Hash, LayoutGrid, ChevronRight, Dices, Flame,';
const newLine = '  Hash, LayoutGrid, ChevronRight, Dices,';
if (text.includes(oldLine)) {
  text = text.replace(oldLine, newLine);
  fs.writeFileSync(file, text, 'utf8');
  console.log('OK removed duplicate Flame');
} else {
  console.log('SKIP: line not found');
}
