import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function parseArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return null;
}

const includeAll = process.argv.includes('--all');
const targetDir = path.resolve(parseArgValue('--dir') || 'release');
let targetVersion = parseArgValue('--version');
if (!targetVersion && !includeAll) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf-8'));
    targetVersion = pkg.version || null;
  } catch {
    targetVersion = null;
  }
}

const BINARY_EXTENSIONS = ['.exe', '.dmg', '.zip', '.appimage', '.deb'];

if (!fs.existsSync(targetDir)) {
  console.error(`[checksums] Directory does not exist: ${targetDir}`);
  process.exit(1);
}

const entries = fs
  .readdirSync(targetDir, { withFileTypes: true })
  .filter((entry) => {
    if (!entry.isFile()) return false;
    const name = entry.name;
    const lower = name.toLowerCase();
    if (name === 'SHA256SUMS.txt' || lower.endsWith('.blockmap')) return false;
    if (lower.startsWith('latest') && lower.endsWith('.yml')) return true;
    const isBinary = BINARY_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!isBinary) return false;
    if (!includeAll && targetVersion) {
      return name.includes(targetVersion);
    }
    return true;
  })
  .map((entry) => entry.name)
  .sort();

if (entries.length === 0) {
  console.error(`[checksums] No matching release artifacts found in ${targetDir}`);
  process.exit(1);
}

const lines = [];
for (const filename of entries) {
  const fullPath = path.join(targetDir, filename);
  const hash = crypto.createHash('sha256');
  const buf = fs.readFileSync(fullPath);
  hash.update(buf);
  const hex = hash.digest('hex');
  lines.push(`${hex}  ${filename}`);
  console.log(`${hex}  ${filename}`);
}

const outPath = path.join(targetDir, 'SHA256SUMS.txt');
fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf-8');
console.log(`[checksums] Wrote ${lines.length} entries to ${outPath}`);
