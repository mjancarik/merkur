'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { rollup } = require('rollup');
const { nodeResolve } = require('@rollup/plugin-node-resolve');

const inventory = require('./inventory.cjs');
const smoke = require('./fixtures.cjs');

function packageOutput(packageName, file) {
  const pkg = inventory.packages.find(({ name }) => name === packageName);
  assert.ok(pkg, `Missing package inventory for ${packageName}`);
  assert.ok(
    pkg.generatedOutputs.some(({ file: output }) => output === file) ||
      pkg.references.some(({ file: target }) => target === file),
    `Uninventoried browser output ${packageName}/${file}`,
  );
  return path.join(inventory.root, pkg.directory, file);
}

for (const file of ['lib/index.mjs', 'lib/index.es9.mjs']) {
  test(`router ${file} bundles for browsers without CommonJS conversion`, async () => {
    const bundle = await rollup({
      input: packageOutput('@merkur/plugin-router', file),
      external: (id) =>
        !id.startsWith('.') &&
        !path.isAbsolute(id) &&
        id !== 'universal-router/generateUrls/index.js',
      plugins: [nodeResolve({ browser: true })],
    });

    try {
      await bundle.generate({ format: 'es' });
      assert.ok(
        bundle.watchFiles.some((file) =>
          file.endsWith('/universal-router/generateUrls/module.js'),
        ),
      );
    } finally {
      await bundle.close();
    }
  });
}

test('Core UMD bundle exposes a usable browser-global API in an isolated VM', () => {
  const coreBundle = packageOutput('@merkur/core', 'lib/index.umd.js');
  const context = vm.createContext({});
  const source = fs.readFileSync(coreBundle, 'utf8');

  vm.runInContext(source, context, {
    filename: 'packages/core/lib/index.umd.js',
  });

  const core = context.Merkur.Core;
  assert.equal(typeof core.isFunction, 'function');

  const target = { retained: 1 };
  assert.equal(core.isFunction(core.assignMissingKeys), true);
  assert.equal(core.isFunction({}), false);
  assert.equal(
    core.assignMissingKeys(target, { retained: 2, added: 3 }),
    target,
  );
  assert.equal(target.retained, 1);
  assert.equal(target.added, 3);
});

test('generated dev client instruments widget creation with an isolated fake WebSocket', async () => {
  const file = packageOutput('@merkur/cli', 'lib/devClient.mjs');
  const source = fs.readFileSync(file, 'utf8');

  await smoke.withDom(async (window) => {
    const sockets = [];
    const sentMessages = [];
    class FakeWebSocket {
      constructor(url) {
        this.url = url;
        sockets.push(this);
      }

      send(message) {
        sentMessages.push(message);
      }

      close() {}
    }

    window.WebSocket = FakeWebSocket;
    window.__merkur_dev__ = {
      merkurConfig: {
        socketServer: { protocol: 'ws:', host: 'smoke.invalid:9000' },
      },
    };
    window.__merkur__ = {
      async create(definition) {
        return { definition };
      },
    };

    window.eval(source);
    assert.equal(sockets.length, 1);
    assert.equal(sockets[0].url, 'ws://smoke.invalid:9000');
    assert.equal(typeof window.__merkur_dev__.webSocket.send, 'function');
    window.__merkur_dev__.webSocket.send('smoke-message');
    assert.deepEqual(sentMessages, ['smoke-message']);

    const widget = await window.__merkur__.create({ name: 'smoke-widget' });
    assert.deepEqual(widget.definition, { name: 'smoke-widget' });
    assert.equal(window.__merkur_dev__.widgets[0], widget);
  });
});
