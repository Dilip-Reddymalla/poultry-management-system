import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const clientRoot = join(__dirname, "..");

function loadJson(rel) {
  return JSON.parse(readFileSync(join(clientRoot, rel), "utf8"));
}

function loadText(rel) {
  return readFileSync(join(clientRoot, rel), "utf8");
}

const en = loadJson("src/i18n/locales/en.json");
const hi = loadJson("src/i18n/locales/hi.json");
const te = loadJson("src/i18n/locales/te.json");
const serverCodes = loadText("../server/src/utils/error-codes.ts");

function extractCodeNames(codeExport) {
  const text = codeExport.trim();
  const match = text.match(/export const ErrorCodes = \{([\s\S]*?)\} as const;/);
  if (!match) return [];
  const body = match[1];
  const keys = [];
  const re = /^\s*(\w+):\s*["']\w+["']/gm;
  let m;
  while ((m = re.exec(body)) !== null) {
    keys.push(m[1]);
  }
  return keys;
}

function getLocaleErrorKeys(locale) {
  const keys = new Set();
  if (locale.error?.code) {
    for (const k of Object.keys(locale.error.code)) keys.add(`error.code.${k}`);
  }
  for (const [status, key] of Object.entries({
    0: "error.offline",
    401: "error.sessionEnded",
    403: "error.forbidden",
    404: "error.notFound",
    409: "error.conflict",
    429: "error.tooManyAttempts",
    500: "error.serverProblem",
  })) {
    keys.add(key);
  }
  keys.add("error.generic");
  return keys;
}

const localeKeys = new Set();
for (const loc of [en, hi, te]) {
  for (const k of getLocaleErrorKeys(loc)) localeKeys.add(k);
}

const GENERIC_CODES = new Set([
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "TOO_MANY_REQUESTS",
  "INTERNAL",
]);

const serverCodeNames = extractCodeNames(serverCodes).filter(
  (code) => !GENERIC_CODES.has(code),
);

let failed = false;

for (const code of serverCodeNames) {
  const key = `error.code.${code}`;
  if (!localeKeys.has(key)) {
    console.error(`❌ Missing locale key for error code: ${key} (in all 3 locales)`);
    failed = true;
  }
}

if (failed) {
  console.error("\n❌ Error-code → locale coverage check failed.");
  process.exit(1);
}

console.log(`✅ Error-code locale coverage OK (${serverCodeNames.length} codes mapped in en/hi/te).`);