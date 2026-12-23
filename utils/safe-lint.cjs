'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { excludedNameReason } = require('./safe-paths.cjs');

const extension = /\.(?:[cm]?[jt]s|[jt]sx|svelte)$/;
const rootExclusions = new Set([
  'docs',
  'doc',
  'node_modules',
  'my-widget',
  'esbuild-widget',
  'swc-widget',
  'website',
]);
const packageExclusions = new Set(['dist', 'lib', 'coverage', 'node_modules']);
const configs = ['biome.json', 'packages/tools/biome.shared.json'];

function isExcludedName(name) {
  return name.startsWith('.') || excludedNameReason(name);
}

function isIgnored(relative) {
  const [first, , third] = relative.split(path.sep);
  return (
    rootExclusions.has(first) ||
    (first === 'packages' && packageExclusions.has(third)) ||
    relative === path.join('packages', 'cli', 'bin', 'merkur.mjs')
  );
}

async function findLintFiles(root, isIgnored) {
  const pending = [root];
  const files = [];
  let excluded = 0;

  while (pending.length) {
    const directory = pending.pop();
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (isExcludedName(entry.name)) {
        excluded += 1;
        continue;
      }

      const file = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) {
        excluded += 1;
      } else if (entry.isDirectory()) {
        if (!(await isIgnored(`${file}/`))) {
          pending.push(file);
        }
      } else if (
        entry.isFile() &&
        extension.test(entry.name) &&
        !(await isIgnored(file))
      ) {
        files.push(file);
      }
    }
  }

  return { files, excluded };
}

function relativeTo(root, file) {
  const relative = path.relative(root, path.resolve(root, file));
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`Path must be inside the repository: ${file}`);
  }
  return relative;
}

function regularFile(root, relative) {
  const parts = relative.split(path.sep);
  if (isIgnored(relative) || parts.some(isExcludedName)) return false;
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (
      !stat ||
      (index === parts.length - 1 ? !stat.isFile() : !stat.isDirectory())
    ) {
      return false;
    }
  }
  return true;
}

function readRegularFile(root, relative) {
  if (!regularFile(root, relative)) {
    throw new Error(`Not an eligible regular file: ${relative}`);
  }
  const fd = fs.openSync(
    path.join(root, relative),
    fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0),
  );
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) throw new Error(`Not a regular file: ${relative}`);
    return { stat, bytes: fs.readFileSync(fd) };
  } finally {
    fs.closeSync(fd);
  }
}

function workspaceDirectory(root, selector) {
  const match = /^(?:@merkur\/|packages\/)([a-z][a-z0-9-]*)$/.exec(selector);
  if (!match) throw new Error(`Invalid workspace selector: ${selector}`);
  const relative = path.join('packages', match[1], 'package.json');
  if (!regularFile(root, relative))
    throw new Error(`Unknown workspace: ${selector}`);
  const pkg = JSON.parse(readRegularFile(root, relative).bytes);
  if (selector.startsWith('@') && pkg.name !== selector) {
    throw new Error(`Unknown workspace: ${selector}`);
  }
  return path.join(root, path.dirname(relative));
}

async function selectFiles(root, args) {
  if (args[0] === '--files') {
    const files = new Set();
    let excluded = 0;
    for (const file of args.slice(1)) {
      if (file.startsWith('-')) throw new Error(`Unrecognized option: ${file}`);
      const relative = relativeTo(root, file);
      if (extension.test(relative) && regularFile(root, relative))
        files.add(relative);
      else excluded += 1;
    }
    return { files: [...files].sort(), excluded, write: false };
  }

  const write = args[0] === '--write';
  const scope = args[0]?.startsWith('--workspace=')
    ? workspaceDirectory(root, args[0].slice('--workspace='.length))
    : root;
  if (args.length > 1 || (args.length && !write && scope === root)) {
    throw new Error(
      'Expected --write, --workspace=<name>, or --files [paths].',
    );
  }
  const selected = await findLintFiles(scope, (file) =>
    isIgnored(relativeTo(root, file)),
  );
  if (!selected.files.length)
    throw new Error('No eligible source files found.');
  return {
    files: selected.files.map((file) => relativeTo(root, file)).sort(),
    excluded: selected.excluded,
    write,
  };
}

function assertUnchanged(root, { relative, stat, bytes }) {
  const current = readRegularFile(root, relative);
  if (
    current.stat.dev !== stat.dev ||
    current.stat.ino !== stat.ino ||
    current.stat.mode !== stat.mode ||
    !current.bytes.equals(bytes)
  ) {
    throw new Error(`File changed during lint; not overwriting ${relative}`);
  }
}

function publishFixes(root, staging, snapshots) {
  const changed = snapshots.flatMap((snapshot) => {
    const { bytes } = readRegularFile(staging, snapshot.relative);
    return bytes.equals(snapshot.bytes) ? [] : [{ snapshot, bytes }];
  });
  for (const { snapshot } of changed) assertUnchanged(root, snapshot);

  for (const { snapshot, bytes } of changed) {
    const target = path.join(root, snapshot.relative);
    const temp = fs.mkdtempSync(
      path.join(path.dirname(target), '.merkur-lint-'),
    );
    try {
      const replacement = path.join(temp, 'replacement');
      fs.writeFileSync(replacement, bytes);
      fs.chmodSync(replacement, snapshot.stat.mode & 0o777);
      assertUnchanged(root, snapshot);
      fs.renameSync(replacement, target);
      process.stdout.write(`Fixed ${snapshot.relative}\n`);
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  }
}

function biomeBatch(staging, files, write, signal) {
  const cli = require.resolve('@biomejs/biome/bin/biome');
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        cli,
        'check',
        '--config-path=./biome.json',
        ...(write ? ['--write'] : []),
        '--',
        ...files,
      ],
      { cwd: staging, stdio: 'inherit', signal },
    );
    let failure;
    child.on('error', (error) => {
      failure = error;
    });
    child.on('close', (status, exitSignal) => {
      if (failure) reject(failure);
      else if (exitSignal)
        reject(new Error(`Biome stopped with ${exitSignal}`));
      else resolve(status);
    });
  });
}

async function runLint(root, args, { execute = biomeBatch } = {}) {
  const { files, excluded, write } = await selectFiles(root, args);
  if (!files.length) {
    process.stdout.write(
      `No eligible files selected; excluded ${excluded} paths.\n`,
    );
    return 0;
  }

  const tempRoot = fs.realpathSync(os.tmpdir());
  if (tempRoot === root || tempRoot.startsWith(`${root}${path.sep}`)) {
    throw new Error('Lint needs a temporary directory outside the repository.');
  }
  const staging = fs.mkdtempSync(path.join(tempRoot, 'merkur-biome-'));
  const controller = new AbortController();
  const abort = () => controller.abort();
  process.once('SIGINT', abort);
  process.once('SIGTERM', abort);
  try {
    const snapshots = [...configs, ...files]
      .map((relative) => {
        const source = readRegularFile(root, relative);
        const target = path.join(staging, relative);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, source.bytes, { flag: 'wx' });
        return { relative, ...source };
      })
      .slice(configs.length);
    let status = 0;
    let batch = [];
    let size = 0;
    for (const file of files) {
      const length = Buffer.byteLength(file) + 4;
      if (size + length > 8000 && batch.length) {
        status = Math.max(
          status,
          await execute(staging, batch, write, controller.signal),
        );
        batch = [];
        size = 0;
      }
      batch.push(`.${path.sep}${file}`);
      size += length;
    }
    status = Math.max(
      status,
      await execute(staging, batch, write, controller.signal),
    );
    controller.signal.throwIfAborted();
    if (write && status === 0) publishFixes(root, staging, snapshots);
    process.stdout.write(
      `Selected ${files.length} files; excluded ${excluded} paths.\n`,
    );
    return status;
  } finally {
    process.removeListener('SIGINT', abort);
    process.removeListener('SIGTERM', abort);
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

if (require.main === module) {
  runLint(fs.realpathSync(path.resolve(__dirname, '..')), process.argv.slice(2))
    .then((status) => {
      process.exitCode = status;
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

module.exports = { findLintFiles, runLint };
