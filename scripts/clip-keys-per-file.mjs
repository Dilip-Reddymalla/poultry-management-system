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

for (const f of walk(root)) {
  const s = readFileSync(f, 'utf8');
  const lines = s.split('\n');
  const keysInFile = new Map(); // key -> array of line numbers
  const re = /t\("([a-zA-Z0-9_.]+)"\)/g;
  for (let i = 0; i < lines.length; i++) {
    let mm;
    re.lastIndex = 0;
    while ((mm = re.exec(lines[i])) !== null) {
      const k = mm[1];
      if (clipKeys.has(k)) {
        if (!keysInFile.has(k)) keysInFile.set(k, []);
        keysInFile.get(k).push(i + 1);
      }
    }
  }
  if (keysInFile.size > 0) {
    console.log('### ' + f.split(/[\\/]/).pop());
    for (const [k, linesArr] of keysInFile) {
      console.log('  ' + k + '  (lines ' + linesArr.join(',') + ')');
    }
  }
}
