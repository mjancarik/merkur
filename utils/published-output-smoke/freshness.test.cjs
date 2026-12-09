'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const inventory = require('./inventory.cjs');

test('declared build artifacts were written by the current build', () => {
  const startedAt = Number(process.env.MERKUR_SMOKE_BUILD_STARTED_MS);
  assert.ok(Number.isFinite(startedAt) && startedAt > 0, 'missing build start');

  const stale = inventory.packages.flatMap((pkg) =>
    [...new Set(pkg.references.map(({ file }) => file))]
      .filter((file) => file?.startsWith('lib/'))
      .filter(
        (file) =>
          fs.statSync(path.join(inventory.root, pkg.directory, file)).mtimeMs <
          startedAt,
      )
      .map((file) => `${pkg.name}/${file}`),
  );
  assert.deepEqual(
    stale,
    [],
    'declared artifacts were not written by the build',
  );
});
