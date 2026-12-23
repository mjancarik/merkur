'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { findLintFiles, runLint } = require('./safe-lint.cjs');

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

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'merkur-lint-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, content) => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    return target;
  };
  write('biome.json', '{"extends":["./packages/tools/biome.shared.json"]}');
  write(
    'packages/tools/biome.shared.json',
    '{"formatter":{"indentStyle":"space"},"assist":{"enabled":false}}',
  );
  return { root, write };
}

test('isolates file-based JSX checks from nested configs and symlinks', async (t) => {
  const { root, write } = fixture(t);
  const source = write('src/view file.js', 'export const view = <div />;\n');
  write('src/biome.json', '{"root":false,"formatter":{"enabled":false}}');
  write('credentials/ignored.js', 'not valid JS !');
  fs.symlinkSync(path.join(root, 'credentials'), path.join(root, 'linked'));

  const direct = spawnSync(
    process.execPath,
    [
      require.resolve('@biomejs/biome/bin/biome'),
      'check',
      '--log-level=debug',
      '--config-path=./biome.json',
      './src/view file.js',
    ],
    { cwd: root, encoding: 'utf8' },
  );
  assert.equal(direct.status, 0, direct.stderr);
  assert.match(direct.stderr + direct.stdout, /Set nested settings/);

  let stagingPath;
  assert.equal(
    await runLint(root, ['--files', source, 'linked/ignored.js'], {
      execute(staging, files, fix) {
        stagingPath = staging;
        assert.deepEqual(files, [`.${path.sep}src${path.sep}view file.js`]);
        assert.equal(fix, false);
        assert.deepEqual(fs.readdirSync(staging).sort(), [
          'biome.json',
          'packages',
          'src',
        ]);
        assert.deepEqual(fs.readdirSync(path.join(staging, 'src')), [
          'view file.js',
        ]);
        const result = spawnSync(
          process.execPath,
          [
            require.resolve('@biomejs/biome/bin/biome'),
            'check',
            '--',
            ...files,
          ],
          { cwd: staging, encoding: 'utf8' },
        );
        assert.equal(result.status, 0, result.stderr + result.stdout);
        return result.status;
      },
    }),
    0,
  );
  assert.equal(fs.existsSync(stagingPath), false);
  assert.equal(
    fs.readFileSync(source, 'utf8'),
    'export const view = <div />;\n',
  );
});

test('publishes fixes only on success and refuses concurrent edits', async (t) => {
  const { root, write } = fixture(t);
  const source = write('src/view.js', 'export const view=1;\n');
  const formatted = 'export const view = 1;\n';
  const original = fs.readFileSync(source, 'utf8');

  const fix = (staging) =>
    fs.writeFileSync(path.join(staging, 'src/view.js'), formatted);
  assert.equal(
    await runLint(root, ['--write'], {
      execute(staging) {
        fix(staging);
        return 1;
      },
    }),
    1,
  );
  assert.equal(fs.readFileSync(source, 'utf8'), original);
  assert.equal(await runLint(root, ['--write']), 0);
  assert.equal(fs.readFileSync(source, 'utf8'), formatted);

  fs.writeFileSync(source, original);
  const concurrentEdit = 'export const view = 2;\n';
  await assert.rejects(
    runLint(root, ['--write'], {
      execute(staging) {
        fix(staging);
        fs.writeFileSync(source, concurrentEdit);
        return 0;
      },
    }),
    /File changed during lint/,
  );
  assert.equal(fs.readFileSync(source, 'utf8'), concurrentEdit);
});

test('checks TypeScript sources and declarations without opening generated types', async (t) => {
  const { root, write } = fixture(t);
  for (const [file, source] of [
    [
      'src/view.tsx',
      'export const view = (label: string) => <div>{label}</div>;\n',
    ],
    ['src/types.d.ts', 'export declare const label: string;\n'],
    ['src/module.mts', 'export const count: number = 1;\n'],
    ['src/module.cts', 'export const count: number = 1;\n'],
  ]) {
    write(file, source);
  }
  write('packages/example/lib/generated.d.ts', 'not valid TypeScript !');
  assert.equal(await runLint(root, []), 0);

  const selected = write('src/view.tsx', 'export const view: = <div />;\n');
  assert.equal(await runLint(root, ['--files', selected]), 1);
});

test('lints Svelte component markup and embedded scripts', async (t) => {
  const { root, write } = fixture(t);
  write(
    'biome.json',
    '{"extends":["./packages/tools/biome.shared.json"],"html":{"experimentalFullSupportEnabled":true}}',
  );
  const file = write(
    'src/Counter.svelte',
    '<script>\n  debugger;\n</script>\n\n<button>Increment</button>\n',
  );
  const cli = require.resolve('@biomejs/biome/bin/biome');
  assert.equal(
    await runLint(root, ['--files', file], {
      execute(staging, files) {
        const result = spawnSync(
          process.execPath,
          [cli, 'check', '--', ...files],
          {
            cwd: staging,
            encoding: 'utf8',
          },
        );
        const output = result.stdout + result.stderr;
        assert.match(output, /lint\/suspicious\/noDebugger/);
        assert.match(output, /lint\/a11y\/useButtonType/);
        return result.status;
      },
    }),
    1,
  );
});

test('an empty explicit selection never falls back to repository discovery', async (t) => {
  const { root, write } = fixture(t);
  write('src/valid.js', 'export const value = 1;\n');
  assert.equal(
    await runLint(root, ['--files'], {
      execute: () => assert.fail('Unexpected Biome invocation'),
    }),
    0,
  );
  await assert.rejects(
    runLint(root, ['--files', '../outside.js']),
    /inside the repository/,
  );
});
