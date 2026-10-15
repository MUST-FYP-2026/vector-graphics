const fs = require('fs');
const file = 'app/community/page.tsx';
let text = fs.readFileSync(file, 'utf8');

const oldBtn = `                    <Link
                      href="/community/ranking"
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-[#f9cf00] transition-colors text-sm"
                      title="\u70ed\u5ea6\u6392\u884c"
                    >
                      <Flame className="w-4 h-4" />
                      \u70ed\u5ea6\u6392\u884c
                    </Link>`;

const newBtn = `                    <Link
                      href="/community/ranking"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-[#f9cf00] transition-colors"
                      title="\u70ed\u5ea6\u6392\u884c"
                    >
                      <Flame className="w-4 h-4" />
                    </Link>`;

if (!text.includes(oldBtn)) {
  console.log('WARN: anchor not found (maybe already changed)');
  process.exit(0);
}
text = text.replace(oldBtn, newBtn);
fs.writeFileSync(file, text, 'utf8');
console.log('OK 1 ranking button -> icon only');
