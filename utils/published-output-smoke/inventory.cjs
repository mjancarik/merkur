'use strict';

const fs = require('node:fs');
const { builtinModules } = require('node:module');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const packagesRoot = path.join(root, 'packages');
const expectedPackageCount = 23;
const builtinModuleNames = new Set(
  builtinModules.flatMap((specifier) => [
    specifier,
    `node:${specifier.replace(/^node:/, '')}`,
  ]),
);

const excludedNamePatterns = [
  /^\.env/i,
  /^(?:\.git|\.history|backup)(?:[-_.]|$)/i,
  /(?:credential|secret-store|secretstore|private-key|privatekey|authentication|auth-config)/i,
  /(?:^|[._-])(?:secret|secrets|auth)(?:[._-]|$)/i,
  /(?:^|[._-])(?:db|database)[._-]?(?:dump|dumps)(?:[._-]|$)/i,
  /(?:^|[._-])(?:prod|production)[._-]?(?:log|logs)(?:[._-]|$)/i,
  /\.(?:bak|log|pem|key|p12|pfx|sql|dump|sqlite|sqlite3|db)$/i,
  /~$/,
];

function excludedNameReason(name) {
  const pattern = excludedNamePatterns.find((candidate) =>
    candidate.test(name),
  );
  return pattern ? 'sensitive-path-excluded' : null;
}

function classifyUnmappedOutput(packageName, file) {
  if (file.endsWith('.d.ts')) {
    return 'declaration-only';
  }
  if (packageName === '@merkur/cli' && file === 'lib/devClient.mjs') {
    return 'isolated-browser-client';
  }
  if (file === 'lib/index.es5.js') {
    return 'legacy-index-runtime';
  }
  if (
    packageName === '@merkur/plugin-router' &&
    file === 'lib/RouterEvents.es5.js'
  ) {
    return 'legacy-router-events';
  }
  if (
    packageName === '@merkur/plugin-component' &&
    file === 'lib/helpers.es9.js'
  ) {
    return 'component-helper-runtime';
  }
  if (
    packageName === '@merkur/plugin-component' &&
    file === 'lib/helpers.umd.js'
  ) {
    return 'component-helper-umd-runtime';
  }
  if (
    ['@merkur/preact', '@merkur/svelte', '@merkur/uhtml'].includes(
      packageName,
    ) &&
    /^lib\/(?:client\/client|server\/server)\.js$/.test(file)
  ) {
    return 'adapter-cjs-runtime';
  }
  return null;
}

function excludedPathReason(candidate) {
  const relative = path.relative(root, candidate);
  if (relative === '..' || relative.startsWith(`..${path.sep}`)) {
    return 'outside-approved-root';
  }
  const excluded = relative
    .split(path.sep)
    .map(excludedNameReason)
    .find(Boolean);
  return excluded || null;
}

function isWithin(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return (
    relative !== '' &&
    !relative.startsWith(`..${path.sep}`) &&
    relative !== '..'
  );
}

function lstatWithoutSymlinks(packageDir, candidate) {
  const excluded = excludedPathReason(candidate);
  if (excluded) {
    return { stat: null, reason: excluded };
  }
  const relative = path.relative(packageDir, candidate);
  let current = packageDir;
  for (const part of relative.split(path.sep)) {
    current = path.join(current, part);
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink()) {
      return { stat: null, reason: 'symlink-not-followed' };
    }
  }
  return { stat: fs.lstatSync(candidate), reason: null };
}

function safeFileResolution(packageDir, target) {
  const requested = path.resolve(packageDir, target);
  const excluded = excludedPathReason(requested);
  if (excluded) {
    return { requested: target, file: null, reason: excluded };
  }
  if (!isWithin(packageDir, requested)) {
    return { requested: target, file: null, reason: 'outside-package' };
  }

  const candidates = [requested];
  if (!path.extname(requested)) {
    candidates.push(
      `${requested}.js`,
      `${requested}.cjs`,
      `${requested}.mjs`,
      path.join(requested, 'index.js'),
      path.join(requested, 'index.cjs'),
      path.join(requested, 'index.mjs'),
    );
  }

  for (const candidate of candidates) {
    if (!isWithin(packageDir, candidate)) {
      continue;
    }

    try {
      const { stat, reason } = lstatWithoutSymlinks(packageDir, candidate);
      if (!stat) {
        return { requested: target, file: null, reason };
      }
      if (stat.isFile()) {
        return {
          requested: target,
          file: path.relative(packageDir, candidate).split(path.sep).join('/'),
          reason: null,
        };
      }
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
        throw error;
      }
    }
  }

  return { requested: target, file: null, reason: 'missing' };
}

function isLocalBrowserTarget(target) {
  return (
    target.startsWith('.') ||
    path.isAbsolute(target) ||
    /^[A-Za-z]:[\\/]/.test(target)
  );
}

function packageNameFromSpecifier(specifier) {
  if (
    typeof specifier !== 'string' ||
    !specifier ||
    specifier.includes('\\') ||
    path.isAbsolute(specifier) ||
    specifier.startsWith('.') ||
    specifier.startsWith('~')
  ) {
    return null;
  }

  const parts = specifier.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    return null;
  }

  if (parts[0].startsWith('@')) {
    return parts.length > 1 ? `${parts[0]}/${parts[1]}` : null;
  }

  return parts[0];
}

function externalBrowserReference(role, specifier, declaredDependencies) {
  const builtinName = specifier.replace(/^node:/, '').split('/')[0];
  if (
    builtinModuleNames.has(specifier) ||
    builtinModuleNames.has(builtinName)
  ) {
    return {
      role,
      targetType: 'node-builtin',
      specifier,
      dependencyName: null,
      dependencyDeclared: true,
    };
  }

  const dependencyName = packageNameFromSpecifier(specifier);
  return {
    role,
    targetType: 'external-package',
    specifier,
    dependencyName,
    dependencyDeclared:
      dependencyName !== null && declaredDependencies.has(dependencyName),
  };
}

function visitTargets(
  value,
  role,
  packageDir,
  references,
  declaredDependencies,
) {
  if (typeof value === 'string') {
    if (role.startsWith('browser:') && !isLocalBrowserTarget(value)) {
      references.push(
        externalBrowserReference(
          'browser-external-target',
          value,
          declaredDependencies,
        ),
      );
    } else {
      references.push({ role, ...safeFileResolution(packageDir, value) });
    }
    return;
  }

  if (!value || typeof value !== 'object') {
    return;
  }

  for (const [key, nested] of Object.entries(value)) {
    if (role === 'browser') {
      if (isLocalBrowserTarget(key)) {
        references.push({
          role: 'browser-alias',
          ...safeFileResolution(packageDir, key),
        });
      } else {
        references.push(
          externalBrowserReference(
            'browser-external-source',
            key,
            declaredDependencies,
          ),
        );
      }
    }
    visitTargets(
      nested,
      `${role}:${key}`,
      packageDir,
      references,
      declaredDependencies,
    );
  }
}

function readWorkspaceDirectories() {
  const stat = fs.lstatSync(packagesRoot);
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw new Error('Refusing to traverse an unsafe packages directory');
  }

  const directories = [];
  for (const entry of fs.readdirSync(packagesRoot, { withFileTypes: true })) {
    if (excludedNameReason(entry.name)) {
      continue;
    }
    if (entry.isSymbolicLink()) {
      directories.push({
        name: entry.name,
        skipped: 'symlink-not-followed',
      });
    } else if (entry.isDirectory()) {
      directories.push({ name: entry.name, skipped: null });
    }
  }
  return directories;
}

function readPublishedOutputFiles(packageDir) {
  const libDir = path.join(packageDir, 'lib');
  let libStat;
  try {
    const safeStat = lstatWithoutSymlinks(packageDir, libDir);
    if (!safeStat.stat) {
      return { files: [], excludedEntries: 1, reason: safeStat.reason };
    }
    libStat = safeStat.stat;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { files: [], excludedEntries: 0, reason: null };
    }
    throw error;
  }
  if (!libStat.isDirectory()) {
    return { files: [], excludedEntries: 0, reason: 'lib-not-directory' };
  }

  const result = [];
  const pending = [libDir];
  let excludedEntries = 0;
  while (pending.length) {
    const directory = pending.pop();
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (excludedNameReason(entry.name)) {
        excludedEntries += 1;
        continue;
      }

      const fullPath = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) {
        excludedEntries += 1;
      } else if (entry.isDirectory()) {
        pending.push(fullPath);
      } else if (entry.isFile() && /\.(?:[cm]?js|d\.ts)$/.test(entry.name)) {
        result.push(
          path.relative(packageDir, fullPath).split(path.sep).join('/'),
        );
      }
    }
  }

  return { files: result.sort(), excludedEntries, reason: null };
}

function createPackageInventory(name) {
  const packageDir = path.join(packagesRoot, name);
  const manifestPath = path.join(packageDir, 'package.json');
  const packageStat = fs.lstatSync(packageDir);
  if (packageStat.isSymbolicLink() || !packageStat.isDirectory()) {
    throw new Error(`Refusing to traverse package directory: packages/${name}`);
  }
  const manifestStat = lstatWithoutSymlinks(packageDir, manifestPath);
  if (!manifestStat.stat || !manifestStat.stat.isFile()) {
    throw new Error(`Refusing to read package manifest: packages/${name}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const references = [];
  const declaredDependencies = new Set([
    ...Object.keys(manifest.dependencies || {}),
    ...Object.keys(manifest.devDependencies || {}),
    ...Object.keys(manifest.optionalDependencies || {}),
    ...Object.keys(manifest.peerDependencies || {}),
  ]);

  for (const field of ['main', 'module', 'unpkg']) {
    if (manifest[field]) {
      visitTargets(
        manifest[field],
        field,
        packageDir,
        references,
        declaredDependencies,
      );
    }
  }
  if (manifest.browser) {
    visitTargets(
      manifest.browser,
      'browser',
      packageDir,
      references,
      declaredDependencies,
    );
  }
  if (manifest.exports) {
    visitTargets(
      manifest.exports,
      'exports',
      packageDir,
      references,
      declaredDependencies,
    );
  }
  if (manifest.bin) {
    visitTargets(
      manifest.bin,
      'bin-not-executed',
      packageDir,
      references,
      declaredDependencies,
    );
  }

  const referencedFiles = new Set(
    references.filter(({ file }) => file).map(({ file }) => file),
  );
  const outputScan = readPublishedOutputFiles(packageDir);
  const generatedOutputs = outputScan.files.map((file) => ({
    file,
    status: referencedFiles.has(file) ? 'manifest-mapped' : 'unmapped',
    classification: referencedFiles.has(file)
      ? 'manifest-target-runtime'
      : classifyUnmappedOutput(manifest.name, file),
  }));

  return {
    name: manifest.name,
    directory: `packages/${name}`,
    references,
    generatedOutputs,
    excludedOutputEntries: outputScan.excludedEntries,
    outputScanReason: outputScan.reason,
  };
}

const workspaceDirectories = readWorkspaceDirectories();
const packageNames = workspaceDirectories
  .filter(({ skipped }) => !skipped)
  .map(({ name }) => name)
  .sort();
const packages = packageNames.map(createPackageInventory);

module.exports = {
  classifyUnmappedOutput,
  excludedNameReason,
  expectedPackageCount,
  packageNames,
  packages,
  root,
  workspaceDirectories,
};
