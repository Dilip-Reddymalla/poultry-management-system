import { readFileSync } from 'fs';

const m = JSON.parse(readFileSync('C:/STUDIES/Courses/Projects/poultry-management-system/client/public/audio/manifest.json', 'utf8'));
const clip = new Set([...m.en, ...m.hi, ...m.te]);

for (const f of [
  'C:/STUDIES/Courses/Projects/poultry-management-system/client/src/features/employees/EmployeeDetailPage.tsx',
  'C:/STUDIES/Courses/Projects/poultry-management-system/client/src/features/workers/WorkerDetailPage.tsx',
]) {
  const s = readFileSync(f, 'utf8');
  const lines = s.split('\n');
  console.log('\n### ' + f.split(/[\\/]/).pop());
  for (let i = 0; i < lines.length; i++) {
    const re = /t\("([a-zA-Z0-9_.]+)"\)/g;
    let mm;
    while ((mm = re.exec(lines[i])) !== null) {
      const k = mm[1];
      if (clip.has(k)) console.log('  clip key: ' + k + ' (line ' + (i + 1) + ')');
    }
  }
}
