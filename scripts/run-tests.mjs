import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const BUILD_DIR = path.join(ROOT, '.tmp-test-build');
const MOCK_ELECTRON = path.join(ROOT, 'tests', 'helpers', 'mock-electron.cjs');
const USER_DATA_TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'luminastock-unit-userdata-'));

fs.rmSync(BUILD_DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(BUILD_DIR, 'utils'), { recursive: true });
fs.mkdirSync(path.join(BUILD_DIR, 'electron'), { recursive: true });

const electronAliasPlugin = {
  name: 'mock-electron-alias',
  setup(buildApi) {
    buildApi.onResolve({ filter: /^electron$/ }, () => ({
      path: MOCK_ELECTRON,
    }));
  },
};

const utilEntries = [
  'src/utils/indicators.ts',
  'src/utils/quant.ts',
  'src/utils/portfolioAnalytics.ts',
  'src/utils/statementParser.ts',
  'src/utils/customScript.ts',
  'src/utils/layoutMetrics.ts',
  'src/utils/format.ts',
  'src/utils/portfolioReport.ts',
  'src/utils/marketHours.ts',
  'shared/alertUtils.ts',
  'shared/cryptoUtils.ts',
  'shared/timeframeUtils.ts',
  'shared/drawingUtils.ts',
  'shared/newsUtils.ts',
];

const electronEntries = [
  'electron/storage.ts',
  'electron/customApiService.ts',
  'electron/brokerService.ts',
  'electron/logger.ts',
  'electron/historyCache.ts',
  'electron/sourceRouter.ts',
  'electron/stockService.ts',
  'electron/cryptoService.ts',
  'electron/updaterService.ts',
  'electron/platformUtils.ts',
  'electron/aiService.ts',
  'electron/mentionSpikeService.ts',
  'electron/newsProviderService.ts',
];

try {
  await Promise.all([
    ...utilEntries.map((entry) =>
      build({
        entryPoints: [path.join(ROOT, entry)],
        bundle: true,
        platform: 'node',
        target: 'node20',
        format: 'cjs',
        outfile: path.join(BUILD_DIR, 'utils', `${path.basename(entry, '.ts')}.cjs`),
      })
    ),
    ...electronEntries.map((entry) =>
      build({
        entryPoints: [path.join(ROOT, entry)],
        bundle: true,
        platform: 'node',
        target: 'node20',
        format: 'cjs',
        plugins: [electronAliasPlugin],
        outfile: path.join(BUILD_DIR, 'electron', `${path.basename(entry, '.ts')}.cjs`),
      })
    ),
  ]);

  execFileSync(
    process.execPath,
    [
      '--test',
      path.join(ROOT, 'tests', 'financial-math.test.mjs'),
      path.join(ROOT, 'tests', 'security-and-routing.test.mjs'),
      path.join(ROOT, 'tests', 'layout-metrics.test.mjs'),
      path.join(ROOT, 'tests', 'mention-spike.test.mjs'),
      path.join(ROOT, 'tests', 'news-dedup-and-providers.test.mjs'),
    ],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        LUMINASTOCK_TEST_USERDATA: USER_DATA_TMP,
        LUMINASTOCK_TEST_BUILD: BUILD_DIR,
        LUMINASTOCK_TEST_SAFESTORAGE: '0',
        LUMINA_TEST_LINUX_FALLBACK: '1',
      },
    }
  );
} finally {
  fs.rmSync(BUILD_DIR, { recursive: true, force: true });
  fs.rmSync(USER_DATA_TMP, { recursive: true, force: true });
}
