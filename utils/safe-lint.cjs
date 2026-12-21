'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { ESLint } = require('eslint');
const { excludedNameReason } = require('./safe-paths.cjs');

async function findLintFiles(root, isIgnored) {
  const pending = [root];
  const files = [];
  let excluded = 0;

  while (pending.length) {
    const directory = pending.pop();
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || excludedNameReason(entry.name)) {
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
        /\.(?:mjs|cjs|js|jsx)$/.test(entry.name) &&
        !(await isIgnored(file))
      ) {
        files.push(file);
      }
    }
  }

  return { files, excluded };
}

async function lint() {
  const root = path.resolve(__dirname, '..');
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: path.join(root, '.eslintrc.js'),
    ignorePath: path.join(root, '.prettierignore'),
    useEslintrc: false,
  });
  const { files, excluded } = await findLintFiles(root, (file) =>
    eslint.isPathIgnored(file),
  );
  const results = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    results.push(...(await eslint.lintText(source, { filePath: file })));
  }

  const formatter = await eslint.loadFormatter();
  process.stdout.write(formatter.format(results));
  process.stdout.write(
    `Linted ${results.length} files; excluded ${excluded} paths.\n`,
  );
  if (results.some((result) => result.errorCount || result.fatalErrorCount)) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  lint().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { findLintFiles };
