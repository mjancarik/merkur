'use strict';

const { spawnSync } = require('node:child_process');

const startedAt = Date.now();
const build = spawnSync(
  process.execPath,
  [
    require.resolve('nx/bin/nx.js'),
    'run-many',
    '-t',
    'build',
    '--skip-nx-cache',
  ],
  { stdio: 'inherit' },
);
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const tests = spawnSync(
  process.execPath,
  [
    '--test',
    'utils/published-output-smoke/freshness.test.cjs',
    'utils/published-output-smoke/node.test.cjs',
    'utils/published-output-smoke/browser.test.cjs',
    'utils/published-output-smoke/jsx.test.cjs',
    'utils/published-output-smoke/custom-element-exports.test.cjs',
    'packages/integration-react/build.test.cjs',
  ],
  {
    stdio: 'inherit',
    env: { ...process.env, MERKUR_SMOKE_BUILD_STARTED_MS: String(startedAt) },
  },
);
if (tests.error) throw tests.error;
process.exit(tests.status ?? 1);
