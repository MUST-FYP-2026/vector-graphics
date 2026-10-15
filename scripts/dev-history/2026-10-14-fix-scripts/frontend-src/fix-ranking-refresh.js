const fs = require('fs');
const file = 'app/community/ranking/page.tsx';
let text = fs.readFileSync(file, 'utf8');

if (!text.includes('useCommunityRefresh')) {
  text = text.replace(
    "import { useEffect, useState } from 'react';",
    "import { useEffect, useState } from 'react';\nimport { useCommunityRefresh } from '@/stores/community-refresh-store';"
  );
  console.log('OK 4a import');
}

if (!text.includes('const communityVersion')) {
  const anchor = "const [period, setPeriod] = useState<PeriodKey>('day');";
  if (text.includes(anchor)) {
    text = text.replace(anchor, anchor + '\n  const communityVersion = useCommunityRefresh((s) => s.version);');
    console.log('OK 4b hook');
  }
}

// useEffect 依赖加 version
const oldDep = '  }, [period]);';
const newDep = '  }, [period, communityVersion]);';
if (text.includes(oldDep) && !text.includes('communityVersion]);')) {
  text = text.replace(oldDep, newDep);
  console.log('OK 4c effect depends on version');
}

fs.writeFileSync(file, text, 'utf8');
console.log('DONE 4');
