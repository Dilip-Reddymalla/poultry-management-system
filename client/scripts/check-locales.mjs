// Locale parity check: the three language files must define the exact same key
// tree, so no screen shows raw key text or silently falls back to English.
// Run via `npm run check:locales` (also used in CI).
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const localesDir = join(__dirname, "..", "src", "i18n", "locales");
const FILES = ["en.json", "hi.json", "te.json"];

function flatten(obj, prefix = "", out = new Set()) {
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flatten(v, full, out);
    } else {
      out.add(full);
    }
  }
  return out;
}

const loaded = {};
for (const f of FILES) {
  try {
    loaded[f] = JSON.parse(readFileSync(join(localesDir, f), "utf8"));
  } catch (e) {
    console.error(`❌ Could not parse ${f}: ${e.message}`);
    process.exit(1);
  }
}

const keys = {};
for (const f of FILES) keys[f] = flatten(loaded[f]);

let failed = false;

// 1. All three files have identical key sets.
const base = FILES[0];
for (const f of FILES.slice(1)) {
  const missing = [...keys[base]].filter((k) => !keys[f].has(k));
  const extra = [...keys[f]].filter((k) => !keys[base].has(k));
  if (missing.length || extra.length) {
    failed = true;
    console.error(`❌ ${f} key mismatch vs ${base}:`);
    if (missing.length) console.error(`   missing: ${missing.join(", ")}`);
    if (extra.length) console.error(`   extra:  ${extra.join(", ")}`);
  }
}

// 2. Every placeholder {{x}} appears in all three files for the same key.
for (const k of keys[base]) {
  const texts = FILES.map((f) => {
    const parts = k.split(".");
    let node = loaded[f];
    for (const p of parts) node = node?.[p];
    return typeof node === "string" ? node : "";
  });
  const placeholders = texts[0].match(/\{\{(\w+)\}\}/g) || [];
  for (let i = 1; i < texts.length; i++) {
    const others = texts[i].match(/\{\{(\w+)\}\}/g) || [];
    if (placeholders.sort().join() !== others.sort().join()) {
      failed = true;
      console.error(`❌ placeholder mismatch for "${k}": ${texts.join(" | ")}`);
    }
  }
}

// 3. Guard against single-brace interpolation tokens like {count}. i18next only
// interpolates {{x}} (double braces); a lone {count} leaks the literal to the
// screen. This check ensures no string uses a single-brace token.
const singleBrace = /\{(?!\{)(\w+)\}(?!\})/;
for (const f of FILES) {
  for (const k of keys[f]) {
    const parts = k.split(".");
    let node = loaded[f];
    for (const p of parts) node = node?.[p];
    if (typeof node === "string" && singleBrace.test(node)) {
      failed = true;
      console.error(`❌ single-brace placeholder in ${f} "${k}": "${node}"`);
    }
  }
}

if (failed) {
  console.error("\n❌ Locale check failed.");
  process.exit(1);
}
console.log(`✅ Locale parity OK (${FILES.join(", ")} — ${keys[base].size} keys each).`);
