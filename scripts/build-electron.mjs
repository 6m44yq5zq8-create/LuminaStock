import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('dist-electron');
fs.mkdirSync(outDir, { recursive: true });

await Promise.all([
  build({
    entryPoints: ['electron/main.ts'],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: 'dist-electron/main.cjs',
    external: ['electron'],
    sourcemap: false,
  }),
  build({
    entryPoints: ['electron/preload.ts'],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    outfile: 'dist-electron/preload.cjs',
    external: ['electron'],
    sourcemap: false,
  }),
]);

console.log('[build-electron] Built main.cjs and preload.cjs successfully.');
