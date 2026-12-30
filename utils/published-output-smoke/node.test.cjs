'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const ts = require('typescript');
const { rollup } = require('rollup');
const { test } = require('node:test');

const inventory = require('./inventory.cjs');
const smoke = require('./fixtures.cjs');

const coreCjs = require(
  path.join(inventory.root, 'packages/core/lib/index.cjs'),
);
const componentCjs = require(
  path.join(inventory.root, 'packages/plugin-component/lib/index.cjs'),
);
const packageByName = new Map(inventory.packages.map((pkg) => [pkg.name, pkg]));

function packagePath(packageName, relativeFile) {
  const pkg = packageByName.get(packageName);
  assert.ok(pkg, `Unknown inventoried package ${packageName}`);
  const target = path.join(inventory.root, pkg.directory, relativeFile);
  assert.ok(
    pkg.references.some(({ file }) => file === relativeFile) ||
      pkg.generatedOutputs.some(({ file }) => file === relativeFile),
    `Uninventoried output access: ${packageName}/${relativeFile}`,
  );
  return target;
}

async function loadOutput(packageName, relativeFile) {
  const target = packagePath(packageName, relativeFile);
  const load = async () => {
    return relativeFile.endsWith('.mjs')
      ? import(pathToFileURL(target).href)
      : require(target);
  };

  return ['@merkur/esmj-dom', '@merkur/uhtml'].includes(packageName)
    ? smoke.withDom(load)
    : load();
}

function indexOutputFiles(pkg) {
  return [
    ...new Set([
      ...pkg.references.map(({ file }) => file).filter(Boolean),
      ...pkg.generatedOutputs.map(({ file }) => file),
    ]),
  ]
    .filter((file) =>
      /^lib\/index(?:\.es\d+|\.es5)?\.(?:cjs|mjs|js|umd\.js)$/.test(file),
    )
    .sort();
}

function hasInventoriedOutput(pkg, file) {
  return (
    pkg.references.some((reference) => reference.file === file) ||
    pkg.generatedOutputs.some((output) => output.file === file)
  );
}

const indexProbes = {
  '@merkur/cli': (module) => {
    const server = { protocol: 'http:', host: 'local.test:80', port: 80 };
    module.addServerConfig(server, {
      protocol: 'https:',
      hostname: 'smoke.test',
      port: 443,
    });
    assert.equal(server.origin, 'https://smoke.test');
  },
  '@merkur/core': (module) => smoke.assertCoreBehavior(module),
  '@merkur/integration': (module) => smoke.assertIntegrationBehavior(module),
  '@merkur/integration-custom-element': (module) =>
    smoke.assertCustomElementBehavior(module),
  '@merkur/integration-react': (module) => smoke.assertReactBehavior(module),
  '@merkur/plugin-component': (module) => smoke.assertComponentBehavior(module),
  '@merkur/plugin-css-scrambler': (module) =>
    smoke.assertCssScramblerBehavior(module),
  '@merkur/plugin-error': (module) => smoke.assertErrorBehavior(module),
  '@merkur/plugin-event-emitter': (module) =>
    smoke.assertEventEmitterBehavior(coreCjs, module),
  '@merkur/plugin-graphql-client': (module) =>
    smoke.assertGraphqlBehavior(module),
  '@merkur/plugin-http-cache': (module) =>
    smoke.assertHttpCacheBehavior(module),
  '@merkur/plugin-http-client': (module) =>
    smoke.assertHttpClientBehavior(module),
  '@merkur/plugin-router': (module) => smoke.assertRouterBehavior(module),
  '@merkur/plugin-select-preact': (module) => {
    const widget = { name: 'smoke-widget' };
    const children = 'published output';
    const vnode = module.SelectProvider({ widget, children });
    assert.equal(typeof vnode.type, 'function');
    assert.equal(vnode.props.value, widget);
    assert.equal(vnode.props.children, children);
  },
  '@merkur/plugin-session-storage': (module) =>
    smoke.assertSessionStorageBehavior(module),
  '@merkur/plugin-validation': (module) =>
    smoke.assertValidationBehavior(coreCjs, componentCjs, module),
  '@merkur/tool-storybook': (module) => smoke.assertStorybookBehavior(module),
};

const legacyIndexProbes = {
  '@merkur/integration': (module) =>
    smoke.assertLegacyIntegrationBehavior(module),
  '@merkur/plugin-component': (module) =>
    smoke.assertLegacyComponentBehavior(module),
  '@merkur/plugin-error': (module) => smoke.assertLegacyErrorBehavior(module),
  '@merkur/plugin-graphql-client': (module) =>
    smoke.assertLegacyGraphqlBehavior(module),
  '@merkur/plugin-http-client': (module) =>
    smoke.assertLegacyHttpClientBehavior(module),
  '@merkur/tool-storybook': (module) =>
    smoke.assertLegacyStorybookBehavior(module),
};

const plannedExportFiles = new Set();
for (const pkg of inventory.packages) {
  for (const file of indexOutputFiles(pkg)) {
    plannedExportFiles.add(`${pkg.name}/${file}`);
  }
}
for (const [packageName, files] of Object.entries({
  '@merkur/cli': [
    'lib/index.cjs',
    'lib/index.mjs',
    'lib/server.cjs',
    'lib/server.mjs',
    'bin/merkur.mjs',
  ],
  '@merkur/tools': ['index.js', 'bin/merkurTools.js'],
  '@merkur/tool-webpack': ['index.cjs'],
  '@merkur/create-widget': ['bin/createWidget.mjs'],
  '@merkur/integration': ['server/index.js'],
  '@merkur/integration-custom-element': ['cli/index.mjs', 'cli/cssBundle.mjs'],
  '@merkur/plugin-component': [
    'lib/helpers.js',
    'lib/helpers.cjs',
    'lib/helpers.mjs',
    'lib/helpers.es9.js',
    'lib/helpers.es9.cjs',
    'lib/helpers.es9.mjs',
    'lib/helpers.umd.js',
  ],
  '@merkur/plugin-css-scrambler': ['postcss/index.js', 'server/index.js'],
  '@merkur/plugin-error': ['server/index.js'],
  '@merkur/plugin-graphql-client': ['webpack.js'],
  '@merkur/plugin-router': [
    'lib/RouterEvents.js',
    'lib/RouterEvents.cjs',
    'lib/RouterEvents.mjs',
    'lib/RouterEvents.es9.cjs',
    'lib/RouterEvents.es9.mjs',
    'lib/RouterEvents.es5.js',
  ],
  '@merkur/preact': [
    'lib/client/client.cjs',
    'lib/client/client.mjs',
    'lib/client/client.js',
    'lib/server/server.cjs',
    'lib/server/server.mjs',
    'lib/server/server.js',
    'cli/index.mjs',
    'entries/client.js',
    'entries/server.js',
  ],
  '@merkur/esmj-dom': [
    'lib/client/client.cjs',
    'lib/client/client.mjs',
    'lib/client/client.js',
    'lib/server/server.cjs',
    'lib/server/server.mjs',
    'lib/server/server.js',
    'cli/index.mjs',
    'entries/client.js',
    'entries/server.js',
  ],
  '@merkur/svelte': [
    'lib/client/client.cjs',
    'lib/client/client.mjs',
    'lib/client/client.js',
    'lib/server/server.cjs',
    'lib/server/server.mjs',
    'lib/server/server.js',
    'cli/index.mjs',
    'entries/client.js',
    'entries/server.js',
    'webpack/index.js',
  ],
  '@merkur/uhtml': [
    'lib/client/client.cjs',
    'lib/client/client.mjs',
    'lib/client/client.js',
    'lib/server/server.cjs',
    'lib/server/server.mjs',
    'lib/server/server.js',
    'cli/index.mjs',
    'entries/client.js',
    'entries/server.js',
    'webpack/index.js',
  ],
})) {
  for (const file of files) {
    plannedExportFiles.add(`${packageName}/${file}`);
  }
}

const missingTargets = inventory.packages.flatMap((pkg) =>
  pkg.references
    .filter(
      ({ file, targetType }) =>
        !file &&
        targetType !== 'external-package' &&
        targetType !== 'node-builtin',
    )
    .map(
      ({ role, requested, reason }) =>
        `${pkg.name} ${role} ${requested} (${reason})`,
    ),
);
const unmappedOutputs = inventory.packages.flatMap((pkg) =>
  pkg.generatedOutputs
    .filter(({ status }) => status === 'unmapped')
    .map((output) => ({ packageName: pkg.name, ...output })),
);

test('the inventory derives and validates every workspace package', (t) => {
  assert.equal(inventory.packageNames.length, inventory.expectedPackageCount);
  assert.equal(
    new Set(inventory.packageNames).size,
    inventory.expectedPackageCount,
  );
  assert.equal(
    inventory.workspaceDirectories.filter(({ skipped }) => skipped).length,
    0,
    'workspace symlinks are not followed and must be resolved by the coordinator',
  );
  assert.deepEqual(
    inventory.packages.map(({ name }) => name).sort(),
    inventory.packageNames.map((name) => `@merkur/${name}`).sort(),
  );
  assert.equal(
    inventory.packages.filter(({ outputScanReason }) => outputScanReason)
      .length,
    0,
  );

  t.diagnostic(
    `Workspace manifests inventoried: ${inventory.packageNames.length}`,
  );
  t.diagnostic(
    `Generated outputs requiring explicit classification: ${unmappedOutputs.length}`,
  );
  for (const classification of [
    ...new Set(unmappedOutputs.map(({ classification }) => classification)),
  ]) {
    t.diagnostic(
      `  ${classification}: ${unmappedOutputs.filter((item) => item.classification === classification).length}`,
    );
  }
});

test('sensitive path names are rejected before inventory traversal', () => {
  for (const name of [
    '.env',
    '.env.example',
    '.git',
    '.history',
    'backup',
    'backup-previous',
    'credentials.json',
    'secret-store',
    'private-key.pem',
    'auth.config.js',
    'database.dump',
    'production.log',
    'file.bak',
    'editor-file~',
  ]) {
    assert.ok(inventory.excludedNameReason(name), `${name} must be excluded`);
  }
  assert.equal(inventory.excludedNameReason('lib/index.mjs'), null);
});

test('every published manifest target resolves to a safe package file', () => {
  assert.deepEqual(missingTargets, []);
});

test('external browser mappings are distinct from local files and dependency-owned', () => {
  const externalReferences = inventory.packages.flatMap((pkg) =>
    pkg.references
      .filter(({ targetType }) => targetType === 'external-package')
      .map((reference) => ({ packageName: pkg.name, ...reference })),
  );
  assert.deepEqual(
    externalReferences
      .filter(({ dependencyDeclared }) => !dependencyDeclared)
      .map(({ packageName, role, specifier, dependencyName }) => ({
        packageName,
        role,
        specifier,
        dependencyName,
      })),
    [],
  );
  assert.ok(
    externalReferences.every(
      ({ file, targetType }) =>
        file === undefined && targetType === 'external-package',
    ),
  );

  const routerReferences = externalReferences
    .filter(({ packageName }) => packageName === '@merkur/plugin-router')
    .map(({ role, specifier, dependencyName, dependencyDeclared }) => ({
      role,
      specifier,
      dependencyName,
      dependencyDeclared,
    }));
  assert.deepEqual(routerReferences, [
    {
      role: 'browser-external-source',
      specifier: 'universal-router/generateUrls/index.js',
      dependencyName: 'universal-router',
      dependencyDeclared: true,
    },
    {
      role: 'browser-external-target',
      specifier: 'universal-router/generateUrls/module.js',
      dependencyName: 'universal-router',
      dependencyDeclared: true,
    },
  ]);
});

test('every declared runtime export has a behavior fixture', () => {
  const unplanned = inventory.packages.flatMap((pkg) =>
    pkg.references
      .filter(
        ({ role, file }) =>
          role.startsWith('exports:') &&
          file &&
          !file.endsWith('.d.ts') &&
          !plannedExportFiles.has(`${pkg.name}/${file}`),
      )
      .map(({ role, file }) => `${pkg.name} ${role} ${file}`),
  );
  assert.deepEqual(unplanned, []);
});

test('main, module, browser, unpkg and bin targets have runtime fixtures', () => {
  const runtimeRoles = new Set(['main', 'module', 'unpkg']);
  const unplanned = inventory.packages.flatMap((pkg) =>
    pkg.references
      .filter(
        ({ role, file }) =>
          file &&
          (runtimeRoles.has(role) ||
            role.startsWith('browser') ||
            role.startsWith('bin-not-executed')) &&
          !file.endsWith('.d.ts') &&
          !plannedExportFiles.has(`${pkg.name}/${file}`),
      )
      .map(({ role, file }) => `${pkg.name} ${role} ${file}`),
  );
  assert.deepEqual(unplanned, []);
});

test('every unmapped generated output is classified and covered or rejected', () => {
  const unclassified = unmappedOutputs
    .filter(({ classification }) => !classification)
    .map(({ file }) => file);
  assert.deepEqual(unclassified, []);
  const covered = new Set();
  for (const pkg of inventory.packages) {
    for (const file of indexOutputFiles(pkg)) {
      covered.add(`${pkg.name}/${file}`);
    }
    for (const file of pkg.references
      .filter(({ file }) => file?.endsWith('.d.ts'))
      .map(({ file }) => file)) {
      covered.add(`${pkg.name}/${file}`);
    }
    for (const file of pkg.generatedOutputs
      .filter(({ file }) => file.endsWith('.d.ts'))
      .map(({ file }) => file)) {
      covered.add(`${pkg.name}/${file}`);
    }
  }
  for (const file of [
    'lib/devClient.mjs',
    'lib/helpers.js',
    'lib/helpers.cjs',
    'lib/helpers.mjs',
    'lib/helpers.es9.js',
    'lib/helpers.es9.cjs',
    'lib/helpers.es9.mjs',
    'lib/helpers.umd.js',
    'lib/RouterEvents.js',
    'lib/RouterEvents.cjs',
    'lib/RouterEvents.mjs',
    'lib/RouterEvents.es9.cjs',
    'lib/RouterEvents.es9.mjs',
    'lib/RouterEvents.es5.js',
  ]) {
    const packageName =
      file === 'lib/devClient.mjs'
        ? '@merkur/cli'
        : file.includes('helpers')
          ? '@merkur/plugin-component'
          : '@merkur/plugin-router';
    covered.add(`${packageName}/${file}`);
  }
  for (const packageName of [
    '@merkur/esmj-dom',
    '@merkur/preact',
    '@merkur/svelte',
    '@merkur/uhtml',
  ]) {
    for (const file of [
      'lib/client/client.cjs',
      'lib/server/server.cjs',
      'lib/client/client.js',
      'lib/server/server.js',
    ]) {
      if (
        packageByName
          .get(packageName)
          .generatedOutputs.some((output) => output.file === file)
      ) {
        covered.add(`${packageName}/${file}`);
      }
    }
  }
  assert.deepEqual(
    unmappedOutputs
      .filter(({ packageName, file }) => !covered.has(`${packageName}/${file}`))
      .map(({ packageName, file }) => `${packageName}/${file}`),
    [],
  );
});

test('generated declaration outputs parse as TypeScript declarations', () => {
  const declarationFiles = inventory.packages.flatMap((pkg) => [
    ...pkg.references
      .filter(({ file }) => file?.endsWith('.d.ts'))
      .map(({ file }) => ({ packageName: pkg.name, file })),
    ...pkg.generatedOutputs
      .filter(({ file }) => file.endsWith('.d.ts'))
      .map(({ file }) => ({ packageName: pkg.name, file })),
  ]);
  for (const { packageName, file } of declarationFiles) {
    const target = packagePath(packageName, file);
    const source = ts.createSourceFile(
      target,
      fs.readFileSync(target, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );
    assert.deepEqual(
      source.parseDiagnostics,
      [],
      `${packageName}/${file} must parse`,
    );
  }
});

for (const pkg of inventory.packages) {
  const files = indexOutputFiles(pkg);
  if (!files.length) {
    continue;
  }
  const probe = indexProbes[pkg.name];
  test(`${pkg.name} has an explicit package runtime behavior probe`, () => {
    assert.equal(typeof probe, 'function');
  });
  for (const file of files) {
    const staleArtifactLabel = file.endsWith('.es5.js')
      ? ' (present stale generated artifact)'
      : '';
    test(`${pkg.name} ${file}${staleArtifactLabel} performs package behavior`, async () => {
      const selectedProbe =
        file.endsWith('.es5.js') && legacyIndexProbes[pkg.name]
          ? legacyIndexProbes[pkg.name]
          : probe;
      assert.equal(typeof selectedProbe, 'function');
      await selectedProbe(await loadOutput(pkg.name, file));
    });
  }
}

const componentPackage = packageByName.get('@merkur/plugin-component');
const componentHelperFiles = [
  'lib/helpers.js',
  'lib/helpers.cjs',
  'lib/helpers.mjs',
  'lib/helpers.es9.js',
  'lib/helpers.es9.cjs',
  'lib/helpers.es9.mjs',
  'lib/helpers.umd.js',
].filter((file) => hasInventoriedOutput(componentPackage, file));
for (const file of componentHelperFiles) {
  const staleArtifactLabel =
    file === 'lib/helpers.es9.js' ? ' (present stale generated artifact)' : '';
  test(`@merkur/plugin-component ${file}${staleArtifactLabel} maps views with real helper behavior`, async () => {
    await smoke.assertComponentHelperBehavior(
      await loadOutput('@merkur/plugin-component', file),
    );
  });
}

const routerEventFiles = [
  'lib/RouterEvents.js',
  'lib/RouterEvents.cjs',
  'lib/RouterEvents.mjs',
  'lib/RouterEvents.es9.cjs',
  'lib/RouterEvents.es9.mjs',
  'lib/RouterEvents.es5.js',
];
const routerPackage = packageByName.get('@merkur/plugin-router');
for (const file of routerEventFiles.filter((file) =>
  hasInventoriedOutput(routerPackage, file),
)) {
  const staleArtifactLabel =
    file === 'lib/RouterEvents.es5.js'
      ? ' (present stale generated artifact)'
      : '';
  test(`@merkur/plugin-router ${file}${staleArtifactLabel} exports the redirect event contract`, async () => {
    const module = await loadOutput('@merkur/plugin-router', file);
    const events = module.default ?? module;
    assert.equal(events.REDIRECT, '@merkur/plugin-router.redirect');
  });
}

test('@merkur/plugin-router public specifier loads its ESM API natively', async () => {
  const module = await import('@merkur/plugin-router');
  assert.equal(typeof module.createRouter, 'function');
});

test('@merkur/plugin-router ES9 public subpath loads its ESM API natively', async () => {
  const module = await import('@merkur/plugin-router/lib/index.es9.mjs');
  assert.equal(typeof module.createRouter, 'function');
});

for (const packageName of [
  '@merkur/esmj-dom',
  '@merkur/preact',
  '@merkur/svelte',
  '@merkur/uhtml',
]) {
  const pkg = packageByName.get(packageName);
  const files = [
    ...new Set([
      ...pkg.references.map(({ file }) => file).filter(Boolean),
      ...pkg.generatedOutputs.map(({ file }) => file),
    ]),
  ];
  const clientFiles = files
    .filter((file) => /^lib\/client\/client\.(?:cjs|mjs|js)$/.test(file))
    .sort();
  const serverFiles = files
    .filter((file) => /^lib\/server\/server\.(?:cjs|mjs|js)$/.test(file))
    .sort();

  for (const file of clientFiles) {
    test(`${packageName} ${file} registers a usable client widget factory`, async () => {
      const output = await loadOutput(packageName, file);
      if (packageName === '@merkur/esmj-dom') {
        await smoke.assertEsmjDomClientBehavior(output);
      } else {
        await smoke.assertAdapterClientBehavior(output, packageName);
      }
    });
  }
  for (const file of serverFiles) {
    const behavior =
      packageName === '@merkur/esmj-dom'
        ? 'rejects unsupported server rendering'
        : 'renders real server output';
    test(`${packageName} ${file} ${behavior}`, async () => {
      const output = await loadOutput(packageName, file);
      if (packageName === '@merkur/esmj-dom') {
        await smoke.assertEsmjDomServerBehavior(output);
      } else {
        await smoke.assertAdapterServerBehavior(
          output,
          packageName,
          componentCjs,
        );
      }
    });
  }
}

test('@merkur/esmj-dom/client package export registers a client widget', async () => {
  await smoke.withDom(async () => {
    await smoke.assertEsmjDomClientBehavior(require('@merkur/esmj-dom/client'));
  });
});

test('@merkur/esmj-dom/server package export rejects SSR in Node', async () => {
  await smoke.assertEsmjDomServerBehavior(
    await import('@merkur/esmj-dom/server'),
  );
});

for (const packageName of ['@merkur/cli']) {
  for (const file of ['lib/index.cjs', 'lib/index.mjs']) {
    test(`${packageName} ${file} merges server settings observably`, async () => {
      const module = await loadOutput(packageName, file);
      const server = {
        protocol: 'http:',
        host: 'local.test:80',
        port: 80,
      };
      assert.equal(
        module.addServerConfig(server, {
          protocol: 'https:',
          hostname: 'smoke.test',
          port: 443,
        }),
        server,
      );
      assert.equal(server.origin, 'https://smoke.test');
      assert.equal(
        module.createLogger('smoke', { quiet: true }).info('quiet'),
        undefined,
      );
    });
  }
  for (const file of ['lib/server.cjs', 'lib/server.mjs']) {
    test(`${packageName} ${file} direct-file runtime keeps reload disabled without opening a socket`, async () => {
      const module = await loadOutput(packageName, file);
      assert.equal(
        module.autoReload({ cliConfig: { watch: false } }),
        undefined,
      );
      assert.equal(typeof module.resolveConfig, 'function');
    });
  }
}

function assertCliRootPublicApi(module) {
  assert.equal(typeof module.addServerConfig, 'function');
  assert.equal(typeof module.createLogger, 'function');

  const server = {
    protocol: 'http:',
    host: 'local.test:80',
    port: 80,
  };
  assert.equal(
    module.addServerConfig(server, {
      protocol: 'https:',
      hostname: 'smoke.test',
      port: 443,
    }),
    server,
  );
  assert.equal(server.origin, 'https://smoke.test');
  assert.equal(
    module.createLogger('smoke', { quiet: true }).info('quiet'),
    undefined,
  );
}

function assertCliServerPublicApi(module) {
  assert.equal(typeof module.autoReload, 'function');
  assert.equal(typeof module.resolveConfig, 'function');
  assert.equal(module.autoReload({ cliConfig: { watch: false } }), undefined);
}

test('@merkur/cli public package specifier exposes the root API via native import', async () => {
  assertCliRootPublicApi(await import('@merkur/cli'));
});

test('@merkur/cli public package specifier exposes the root API via require', () => {
  assertCliRootPublicApi(require('@merkur/cli'));
});

test('@merkur/cli/server public package specifier exposes the server API via native import', async () => {
  assertCliServerPublicApi(await import('@merkur/cli/server'));
});

test('@merkur/cli/server public package specifier exposes the server API via require', () => {
  assertCliServerPublicApi(require('@merkur/cli/server'));
});

for (const packageName of [
  '@merkur/esmj-dom',
  '@merkur/preact',
  '@merkur/svelte',
  '@merkur/uhtml',
]) {
  const file = 'cli/index.mjs';
  test(`${packageName} CLI extension mutates only supplied emitter events`, async () => {
    const module = await loadOutput(packageName, file);
    const handlers = new Map();
    module.default({
      emitter: {
        on(eventName, handler) {
          handlers.set(eventName, handler);
        },
      },
      EMITTER_EVENTS: {
        MERKUR_CONFIG: 'merkur',
        TASK_BUILD: 'build',
      },
      cliConfig: { watch: false },
    });
    assert.equal(handlers.size, 2);

    const merkurConfig = {};
    assert.equal(
      handlers.get('merkur')({ merkurConfig }).defaultEntries.client.length,
      1,
    );
    const build = { plugins: [] };
    const result = handlers.get('build')({ build, config: { isServer: true } });
    if (packageName !== '@merkur/esmj-dom') {
      assert.ok(Array.isArray(result.plugins));
    }
    if (packageName === '@merkur/preact') {
      assert.equal(result.jsxImportSource, 'preact');
      assert.equal(result.jsx, 'automatic');
    }
    if (packageName === '@merkur/esmj-dom') {
      assert.equal(result.jsxImportSource, '@esmj/dom');
      assert.equal(result.jsx, 'automatic');
      assert.match(
        merkurConfig.defaultEntries.client[0],
        /packages\/esmj-dom\/entries\/client\.js$/,
      );
      assert.match(
        merkurConfig.defaultEntries.server[0],
        /packages\/esmj-dom\/entries\/server\.js$/,
      );
    }
    if (packageName === '@merkur/svelte') {
      assert.equal(result.conditions.includes('browser'), false);
      assert.equal(result.mainFields.includes('browser'), false);
      const client = handlers.get('build')({
        build,
        config: { isServer: false },
      });
      assert.equal(client.conditions.includes('browser'), true);
    }
    if (packageName === '@merkur/uhtml') {
      assert.ok(result.external.includes('ucontent'));
    }
  });
}

for (const [packageName, file, probe] of [
  [
    '@merkur/integration',
    'server/index.js',
    async (module) => {
      let calls = 0;
      const memoized = module.memo(() => ++calls, {
        generateKey: (value) => value,
      });
      assert.equal(memoized('same'), 1);
      assert.equal(memoized('same'), 1);
      assert.equal(calls, 1);
    },
  ],
  [
    '@merkur/plugin-css-scrambler',
    'postcss/index.js',
    async (module) => {
      await smoke.withTempDirectory(async (directory) => {
        const hashTable = path.join(directory, 'classes.json');
        const postcss = require('postcss');
        const result = await postcss([
          module.postCssScrambler({
            generateHashTable: true,
            hashTable,
            uniqueIdentifier: 'smoke',
          }),
        ]).process('.layout-panel { color: red; }', { from: undefined });
        assert.match(result.css, /\.a_a_[a-z0-9]+ \{/);
        assert.deepEqual(
          JSON.parse(fs.readFileSync(hashTable, 'utf8')).slice(1),
          [['layout'], ['panel']],
        );
        assert.equal(typeof module.applyPostCssScramblePlugin, 'function');
      });
    },
  ],
  [
    '@merkur/plugin-css-scrambler',
    'server/index.js',
    async (module) => {
      await smoke.withTempDirectory(async (directory) => {
        assert.equal(
          module.loadClassnameHashtable(path.join(directory, 'missing.json')),
          null,
        );
      });
    },
  ],
  [
    '@merkur/plugin-error',
    'server/index.js',
    async (module) => {
      let status;
      let payload;
      module.apiErrorMiddleware()(
        { status: 422, message: 'smoke failure' },
        {},
        {
          status(value) {
            status = value;
            return this;
          },
          json(value) {
            payload = value;
          },
        },
        () => {},
      );
      assert.equal(status, 422);
      assert.equal(payload.error.message, 'smoke failure');
    },
  ],
  [
    '@merkur/plugin-graphql-client',
    'webpack.js',
    async (module) => {
      const config = { module: { rules: [] } };
      assert.equal(module.applyGraphqlLoader(config), config);
      assert.equal(config.module.rules.length, 1);
      assert.equal(config.module.rules[0].loader, 'graphql-tag/loader');
    },
  ],
]) {
  test(`${packageName}/${file} executes its published subpath behavior`, async () => {
    await probe(await loadOutput(packageName, file));
  });
}

test('@merkur/integration-custom-element CLI subpaths configure supplied hooks only', async () => {
  const module = await loadOutput(
    '@merkur/integration-custom-element',
    'cli/index.mjs',
  );
  const events = new Map();
  module.default({
    emitter: {
      on(eventName, handler) {
        const registered = events.get(eventName) ?? [];
        registered.push(handler);
        events.set(eventName, registered);
      },
    },
    EMITTER_EVENTS: {
      MERKUR_CONFIG: 'merkur',
      CLI_CONFIG: 'cli',
      TASK_BUILD: 'build',
    },
  });
  const config = {
    widgetServer: {
      staticFolder: 'unused',
      protocol: 'https:',
      host: 'unused.invalid',
      staticPath: '/assets',
    },
    playground: {},
  };
  for (const handler of events.get('merkur')) {
    handler({ merkurConfig: config, cliConfig: { runTasks: [] } });
  }
  assert.equal(config.HMR, false);
  const cliConfig = { runTasks: [] };
  for (const handler of events.get('cli')) {
    handler({ cliConfig });
  }
  assert.deepEqual(cliConfig.runTasks, ['es15', 'es11']);
  assert.equal(cliConfig.writeToDisk, true);

  const cli = await loadOutput(
    '@merkur/integration-custom-element',
    'cli/index.mjs',
  );
  const cssBundle = await loadOutput(
    '@merkur/integration-custom-element',
    'cli/cssBundle.mjs',
  );
  assert.deepEqual(cssBundle.default, {});

  const plugin = cli.merkurCustomElementCssBundlePlugin({
    cliConfig: { quiet: true },
    config: { writeToDisk: false },
  });
  const handlers = {};
  plugin.setup({
    onResolve(options, callback) {
      handlers.resolve = callback;
    },
    onLoad(options, callback) {
      handlers.load = callback;
    },
    onEnd(callback) {
      handlers.end = callback;
    },
  });
  assert.equal(
    handlers.resolve({ path: '@merkur/integration-custom-element/cssBundle' })
      .namespace,
    'merkur-custom-element-css-bundle',
  );
  assert.deepEqual(await handlers.load({ path: 'virtual' }), {
    contents: 'var STYLE={__bundle__:""}; export default STYLE;',
  });
  assert.equal(typeof handlers.end, 'function');
  handlers.end({ metafile: { outputs: {} } });
});

for (const packageName of ['@merkur/svelte', '@merkur/uhtml']) {
  const file = 'webpack/index.js';
  test(`${packageName}/${file} applies safe webpack configuration helpers`, async () => {
    const module = await loadOutput(packageName, file);
    const config = {
      entry: { widget: 'package.json' },
      resolve: { alias: {} },
      module: { rules: [] },
    };
    const result =
      packageName === '@merkur/svelte'
        ? module.applySvelteConfig(config, {
            cwd: inventory.root,
            isServer: true,
          })
        : module.applyUHtmlConfig(config, {
            cwd: inventory.root,
            isServer: false,
          });
    assert.equal(result, config);
    if (packageName === '@merkur/svelte') {
      module.applySvelteWeb(config);
      assert.equal(config.module.rules.length, 1);
      assert.match(String(config.module.rules[0].test), /svelte/);
    }
  });
}

test('@merkur/tool-webpack configures isolated web and node bundles without running a build', () => {
  const webpack = require(packagePath('@merkur/tool-webpack', 'index.cjs'));
  const context = {
    cwd: inventory.root,
    nodeModulesDir: path.join(inventory.root, 'node_modules'),
    isProduction: true,
    publicPath: '/assets/',
    plugins: {},
  };
  const web = webpack.createWebConfig({}, { ...context });
  const node = webpack.createNodeConfig({}, { ...context });
  assert.equal(web.target, 'web');
  assert.equal(web.entry.widget, './src/client.js');
  assert.equal(node.target, 'node');
  assert.equal(node.entry.widget, './src/server.js');
  assert.equal(webpack.createCacheKey({ source: 'smoke' }).length > 0, true);
});

test('@merkur/tools main and bin outputs expose bounded CLI behavior', () => {
  const toolPackage = packageByName.get('@merkur/tools');
  const toolRoot = packagePath('@merkur/tools', 'index.js');
  const rootResult = spawnSync(
    process.execPath,
    ['-e', `require(${JSON.stringify(toolRoot)})`],
    {
      encoding: 'utf8',
      cwd: inventory.root,
    },
  );
  assert.equal(rootResult.status, 0, rootResult.stderr);
  assert.match(rootResult.stdout, /require configs directly/);

  const bin = packagePath('@merkur/tools', 'bin/merkurTools.js');
  const helpResult = spawnSync(process.execPath, [bin, '--help'], {
    encoding: 'utf8',
    cwd: inventory.root,
  });
  assert.equal(helpResult.status, 0, helpResult.stderr);
  assert.match(helpResult.stdout, /livereload command/);
  assert.ok(
    toolPackage.references.some(({ role }) =>
      role.startsWith('bin-not-executed'),
    ),
  );
});

test('@merkur/cli bin parses help in an isolated empty working directory', async () => {
  await smoke.withTempDirectory(async (directory) => {
    const bin = packagePath('@merkur/cli', 'bin/merkur.mjs');
    const result = spawnSync(process.execPath, [bin, '--help'], {
      encoding: 'utf8',
      cwd: directory,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /CLI for Merkur framework/);
    assert.match(result.stdout, /Usage: merkur/);
  });
});

test('@merkur/create-widget bin reports usage without scaffolding or package-manager execution', () => {
  const bin = packagePath('@merkur/create-widget', 'bin/createWidget.mjs');
  const result = spawnSync(process.execPath, [bin], {
    encoding: 'utf8',
    cwd: inventory.root,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Please specify your new project directory/);
});

test('adapter template entrypoints bundle against an isolated synthetic @widget fixture', async () => {
  for (const packageName of [
    '@merkur/esmj-dom',
    '@merkur/preact',
    '@merkur/svelte',
    '@merkur/uhtml',
  ]) {
    for (const target of ['entries/client.js', 'entries/server.js']) {
      const input = packagePath(packageName, target);
      const virtualWidgetId = '\0published-output-smoke-widget';
      const plugin = {
        name: 'published-output-smoke-widget',
        resolveId(source) {
          if (source === '@widget') {
            return virtualWidgetId;
          }
          if (!source.startsWith('.') && !path.isAbsolute(source)) {
            return { id: source, external: true };
          }
          return null;
        },
        load(id) {
          if (id === virtualWidgetId) {
            const name = `smoke-${packageName.split('/').pop()}-${path.basename(target, '.js')}`;
            return `export default {name:${JSON.stringify(name)},version:"1",viewFactory:async()=>({View:()=>"smoke"})};`;
          }
          return null;
        },
      };
      await smoke.withMerkurRegistry(async () => {
        const bundle = await rollup({ input, plugins: [plugin] });
        try {
          const output = await bundle.generate({ format: 'cjs' });
          const generated = output.output.find(({ type }) => type === 'chunk');
          const module = { exports: {} };
          const localRequire = createRequire(input);
          new Function('require', 'module', 'exports', generated.code)(
            localRequire,
            module,
            module.exports,
          );
          if (target === 'entries/server.js') {
            assert.equal(typeof module.exports.createWidget, 'function');
          } else {
            const registeredName = `smoke-${packageName.split('/').pop()}-client`;
            assert.ok(globalThis.__merkur__?.isRegistered(registeredName));
          }
        } finally {
          await bundle.close();
        }
      });
    }
  }
});
