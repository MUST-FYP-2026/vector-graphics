const fs = require('fs');
const file = 'app/community/page.tsx';
let text = fs.readFileSync(file, 'utf8');

if (text.includes('community/ranking')) {
  console.log('SKIP: already patched');
  process.exit(0);
}

const iconAnchor = "  Hash, LayoutGrid, ChevronRight, Dices,";
const iconNew = "  Hash, LayoutGrid, ChevronRight, Dices, Flame,";
if (text.includes(iconAnchor)) {
  text = text.replace(iconAnchor, iconNew);
  console.log('OK 4a import Flame');
} else {
  console.log('WARN 4a: icon line not found');
}

const oldBtn = `                    <button
                      onClick={handleRandom}
                      disabled={randomLoading}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                      title="\u968f\u673a\u4e00\u90e8\u4f5c\u54c1"
                    >
                      {randomLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Dices className="w-4 h-4" />
                      )}
                    </button>`;

const newBtn = oldBtn + `

                    <Link
                      href="/community/ranking"
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-[#f9cf00] transition-colors text-sm"
                      title="\u70ed\u5ea6\u6392\u884c"
                    >
                      <Flame className="w-4 h-4" />
                      \u70ed\u5ea6\u6392\u884c
                    </Link>`;

if (text.includes(oldBtn)) {
  text = text.replace(oldBtn, newBtn);
  console.log('OK 4b ranking button added');
} else {
  console.log('FAIL 4b: anchor not found');
  process.exit(1);
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 4/4');
