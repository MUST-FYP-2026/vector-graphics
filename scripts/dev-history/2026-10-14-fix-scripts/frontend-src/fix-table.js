const fs = require('fs');
const file = 'app/admin/page.tsx';
let text = fs.readFileSync(file, 'utf8');

// 1. table 加 table-fixed + colgroup
if (text.includes('table-fixed')) {
  console.log('SKIP 1: table already fixed');
} else {
  const oldTable = '<table className="w-full text-sm">';
  const newTable = `<table className="w-full text-sm table-fixed">
            <colgroup>
              <col className="w-16" />
              <col className="w-[200px]" />
              <col />
              <col className="w-24" />
              <col className="w-24" />
              <col className="w-[190px]" />
            </colgroup>`;
  if (!text.includes(oldTable)) {
    console.log('FAIL 1: table anchor not found');
    process.exit(1);
  }
  text = text.replace(oldTable, newTable);
  fs.writeFileSync(file, text, 'utf8');
  console.log('OK 1: table-fixed + colgroup');
}

// 2. username Link 加 truncate
const oldLink = '<Link href={`/profile/${u.username}`} className="hover:text-[#f9cf00] transition-colors">';
const newLink = '<Link href={`/profile/${u.username}`} className="hover:text-[#f9cf00] transition-colors truncate" title={u.username}>';
if (text.includes(oldLink)) {
  text = text.replace(oldLink, newLink);
  fs.writeFileSync(file, text, 'utf8');
  console.log('OK 2: username truncate');
} else if (text.includes('truncate" title={u.username}')) {
  console.log('SKIP 2: already truncated');
} else {
  console.log('WARN 2: link anchor not found');
}
