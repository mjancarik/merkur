'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { findLintFiles } = require('./safe-lint.cjs');

test('excludes sensitive paths, ignored directories, and symlinks', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'merkur-safe-lint-'));
  try {
    for (const name of ['src', 'credentials', 'backup', 'ignored']) {
      fs.mkdirSync(path.join(root, name));
      fs.writeFileSync(path.join(root, name, 'test.js'), '');
    }
    fs.writeFileSync(path.join(root, 'src', '.env.js'), '');
    fs.writeFileSync(path.join(root, 'src', 'auth-config.js'), '');
    fs.writeFileSync(path.join(root, 'src', 'ok.jsx'), '');
    fs.symlinkSync(path.join(root, 'credentials'), path.join(root, 'link'));

    const result = await findLintFiles(root, async (file) =>
      file.endsWith(`${path.sep}ignored${path.sep}`),
    );
    assert.deepEqual(result.files.sort(), [
      path.join(root, 'src', 'ok.jsx'),
      path.join(root, 'src', 'test.js'),
    ]);
    assert.equal(result.excluded, 5);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
