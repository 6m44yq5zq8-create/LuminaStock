import { build } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const errors = [];

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

// 1. Validate package.json constraints
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'));
if (pkg.dependencies?.git) {
  errors.push('package.json still lists unused "git" dependency.');
}
if (!pkg.engines?.node || !pkg.engines.node.includes('>=20')) {
  errors.push('package.json must declare "engines": { "node": ">=20.0.0" } for @tailwindcss/vite.');
}

// 2. Security & Electron hygiene static scan
const electronFiles = walkFiles(path.join(ROOT, 'electron'), ['.ts']);
for (const file of electronFiles) {
  const src = fs.readFileSync(file, 'utf-8');
  const rel = path.relative(ROOT, file);
  if (/sandbox\s*:\s*false/.test(src)) {
    errors.push(`${rel}: forbidden "sandbox: false" detected.`);
  }
  if (/nodeIntegration\s*:\s*true/.test(src)) {
    errors.push(`${rel}: forbidden "nodeIntegration: true" detected.`);
  }
  if (/contextIsolation\s*:\s*false/.test(src)) {
    errors.push(`${rel}: forbidden "contextIsolation: false" detected.`);
  }
}

const codeFiles = [
  ...electronFiles,
  ...walkFiles(path.join(ROOT, 'src'), ['.ts', '.tsx']),
  ...walkFiles(path.join(ROOT, 'shared'), ['.ts']),
];
for (const file of codeFiles) {
  const src = fs.readFileSync(file, 'utf-8');
  const rel = path.relative(ROOT, file);
  if (/\beval\s*\(/.test(src)) {
    errors.push(`${rel}: forbidden dynamic eval() detected.`);
  }
  if (/\bnew\s+Function\s*\(/.test(src)) {
    errors.push(`${rel}: forbidden new Function() detected.`);
  }
  if (src.charCodeAt(0) === 0xfeff) {
    errors.push(`${rel}: UTF-8 BOM detected.`);
  }
}

// 3. Locale key parity across all 10 supported languages
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-lint-'));
try {
  const i18nBundle = path.join(tmpDir, 'i18n.cjs');
  await build({
    entryPoints: [path.join(ROOT, 'src/i18n/extra.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: i18nBundle,
  });
  const baseBundle = path.join(tmpDir, 'base.cjs');
  await build({
    entryPoints: [path.join(ROOT, 'src/i18n/translations.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: baseBundle,
  });

  const require = createRequire(import.meta.url);
  const { getTranslations } = require(i18nBundle);
  const { LANGUAGES } = require(baseBundle);

  function flattenKeys(obj, prefix = '') {
    const keys = [];
    for (const [k, v] of Object.entries(obj)) {
      const next = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        keys.push(...flattenKeys(v, next));
      } else {
        keys.push(next);
      }
    }
    return keys.sort();
  }

  const refLang = 'en';
  const refDict = getTranslations(refLang);
  const refKeys = new Set(flattenKeys(refDict));

  for (const meta of LANGUAGES) {
    const dict = getTranslations(meta.code);
    const keys = new Set(flattenKeys(dict));
    for (const k of refKeys) {
      if (!keys.has(k)) {
        errors.push(`i18n[${meta.code}]: missing translation key "${k}".`);
      }
    }
    for (const k of keys) {
      if (!refKeys.has(k)) {
        errors.push(`i18n[${meta.code}]: unexpected extra key "${k}" missing from "${refLang}".`);
      }
    }
  }
  console.log(
    `[lint-check] Verified ${LANGUAGES.length} locales x ${refKeys.size} keys & scanned ${codeFiles.length} TS/TSX files.`
  );
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

if (errors.length > 0) {
  console.error('[lint-check] FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[lint-check] PASSED cleanly.');
