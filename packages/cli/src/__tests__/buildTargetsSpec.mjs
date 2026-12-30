import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const cli = path.resolve(import.meta.dirname, '../../bin/merkur.mjs');
let project;

beforeEach(() => {
  project = mkdtempSync(path.join(tmpdir(), 'merkur-build-targets-'));
  mkdirSync(path.join(project, 'src/entries'), { recursive: true });
  writeFileSync(
    path.join(project, 'merkur.config.mjs'),
    'export default () => ({});\n',
  );
  for (const entry of ['client', 'server']) {
    writeFileSync(
      path.join(project, `src/entries/${entry}.js`),
      'globalThis.merkurBuildTarget = class { field = 42; };\n',
    );
  }
});

afterEach(() => {
  rmSync(project, { recursive: true, force: true });
});

it.each([
  [[], ['es11', 'es15']],
  [
    ['--runTasks', 'node', 'es13', 'es9'],
    ['es13', 'es9'],
  ],
])('builds the selected browser targets (%j)', (args, targets) => {
  execFileSync(process.execPath, [cli, 'build', ...args], { cwd: project });
  expect(readdirSync(path.join(project, 'build/static')).sort()).toEqual(
    targets,
  );
  expect(readdirSync(path.join(project, 'build'))).toContain('widget.cjs');
});
