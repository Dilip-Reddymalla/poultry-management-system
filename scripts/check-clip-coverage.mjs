import { readFileSync } from 'fs';
import { readdirSync } from 'fs';
import { join } from 'path';

const manifestPath = 'C:/STUDIES/Courses/Projects/poultry-management-system/client/public/audio/manifest.json';
const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
const clipKeys = new Set([...m.en, ...m.hi, ...m.te]);

const root = 'C:/STUDIES/Courses/Projects/poultry-management-system/client/src';
function walk(d) {
  let out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (e.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const tKeys = new Set();
for (const f of walk(root)) {
  const s = readFileSync(f, 'utf8');
  const re = /t\("([a-zA-Z0-9_.]+)"\)/g;
  let mm;
  while ((mm = re.exec(s)) !== null) {
    tKeys.add(mm[1]);
  }
}

const inBoth = [...tKeys].filter((k) => clipKeys.has(k));
console.log('total unique t() keys in tsx:', tKeys.size);
console.log('t() keys that HAVE a clip:', inBoth.length);
console.log('--- all keys with clips (sorted) ---');
console.log(inBoth.sort().join('\n'));
