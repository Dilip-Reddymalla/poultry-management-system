import { readFileSync } from 'fs';

const m = JSON.parse(readFileSync('C:/STUDIES/Courses/Projects/poultry-management-system/client/public/audio/manifest.json', 'utf8'));
const clip = new Set([...m.en, ...m.hi, ...m.te]);

const files = process.argv.slice(2);
for (const f of files) {
  const s = readFileSync(f, 'utf8');
  const lines = s.split('\n');
  console.log('\n### ' + f.split(/[\\/]/).pop());
  for (let i = 0; i < lines.length; i++) {
    const re = /t\("([a-zA-Z0-9_.]+)"\)/g;
    let mm;
    while ((mm = re.exec(lines[i])) !== null) {
      const k = mm[1];
      if (clip.has(k)) console.log('  clip: ' + k + ' (line ' + (i + 1) + ')');
    }
  }
}
