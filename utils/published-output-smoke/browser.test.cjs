'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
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

test('legacy Svelte Webpack bundle parses as ES2018', async () => {
  const toolRequire = createRequire(require.resolve('@merkur/tool-webpack'));
  const webpack = toolRequire('webpack');
  const { parse } = createRequire(toolRequire.resolve('webpack'))('acorn');
  const { applyES9Transformation } = require('@merkur/tool-webpack');
  const { applySvelteWeb } = require('@merkur/svelte/webpack');
  const nodeModulesDir = path.join(inventory.root, 'node_modules');

  await smoke.withTempDirectory(async (directory) => {
    const entry = path.join(directory, 'entry.js');
    fs.writeFileSync(
      entry,
      `import { createClassComponent } from 'svelte/legacy';
       import View from './View.svelte';
       createClassComponent({ component: View, target: document.body });`,
    );
    fs.writeFileSync(path.join(directory, 'View.svelte'), '<p>ES9</p>');
    const config = applyES9Transformation(
      applySvelteWeb({
        mode: 'production',
        target: ['web', 'es2018'],
        entry: { widget: entry },
        resolve: { alias: {} },
        output: {
          path: path.join(directory, 'es11'),
          filename: 'widget.js',
        },
        module: { rules: [] },
        optimization: { minimize: false },
      }),
      { cwd: directory, nodeModulesDir, isProduction: true },
    );

    await new Promise((resolve, reject) => {
      webpack(config, (error, stats) => {
        if (error) return reject(error);
        if (stats.hasErrors()) {
          return reject(
            new Error(stats.toString({ all: false, errors: true })),
          );
        }
        resolve();
      });
    });

    const output = fs.readFileSync(
      path.join(directory, 'es9', 'widget.js'),
      'utf8',
    );
    try {
      parse(output, { ecmaVersion: 2018 });
    } catch (error) {
      throw new Error(
        `Invalid ES2018 output near ${output.slice(error.pos - 40, error.pos + 40)}`,
        { cause: error },
      );
    }
  });
});

test('Svelte CLI bundles render, hydrate, update and unmount a widget', async () => {
  const { build } = createRequire(
    path.join(inventory.root, 'packages/cli/package.json'),
  )('esbuild');
  const { default: extend } = await import('@merkur/svelte/cli');
  let configure;
  extend({
    emitter: {
      on(event, handler) {
        if (event === 'build') configure = handler;
      },
    },
    EMITTER_EVENTS: { MERKUR_CONFIG: 'config', TASK_BUILD: 'build' },
    cliConfig: { watch: false },
  });

  await smoke.withTempDirectory(async (directory) => {
    fs.writeFileSync(
      path.join(directory, 'View.svelte'),
      `<script>export let state;</script><p>{state.count}</p>
       <style>p { color: red; }</style>`,
    );
    fs.writeFileSync(path.join(directory, 'Error.svelte'), '<p>Failed</p>');
    const compileWidget = (isServer) =>
      build(
        configure({
          config: { isServer },
          build: {
            stdin: {
              contents: `
                import { createSvelteWidget } from '@merkur/svelte/${isServer ? 'server' : 'client'}';
                import { componentPlugin } from '@merkur/plugin-component';
                import { errorPlugin } from '@merkur/plugin-error';
                import { eventEmitterPlugin } from '@merkur/plugin-event-emitter';
                import View from './View.svelte';
                import ErrorView from './Error.svelte';
                export const createWidget = createSvelteWidget({
                  name: 'svelte-lifecycle',
                  version: '1',
                  $plugins: [componentPlugin, eventEmitterPlugin, errorPlugin],
                  viewFactory: async () => ({
                    View, ErrorView,
                    slot: { extra: { name: 'extra', containerSelector: '#extra', View } },
                  }),
                });
              `,
              resolveDir: directory,
            },
            bundle: true,
            platform: isServer ? 'node' : 'browser',
            format: isServer ? 'cjs' : 'iife',
            globalName: 'svelteWidget',
            outfile: path.join(
              directory,
              isServer ? 'server.cjs' : 'client.js',
            ),
            plugins: [],
          },
        }),
      );

    await compileWidget(true);
    await compileWidget(false);
    const { createWidget } = require(path.join(directory, 'server.cjs'));
    const server = await createWidget({ state: { count: 1 } });
    const { html, slot } = await server.mount();
    assert.equal(slot.extra.name, 'extra');
    assert.equal(slot.extra.containerSelector, '#extra');
    const failed = await createWidget({ error: { status: 500 } });
    const failure = await failed.mount();
    assert.match(failure.html, /<p>Failed<\/p>/);

    await smoke.withDom(async (window) => {
      window.document.body.innerHTML = `<div id="widget">${html}</div>
        <div id="extra">${slot.extra.html}</div>`;
      const main = window.document.querySelector('#widget p');
      const extra = window.document.querySelector('#extra p');
      assert.equal(main?.textContent, '1');
      assert.equal(extra?.textContent, '1');
      window.eval(fs.readFileSync(path.join(directory, 'client.js'), 'utf8'));
      const widget = await window.svelteWidget.createWidget({
        containerSelector: '#widget',
        state: { count: 1 },
        slot,
      });
      await widget.mount();
      assert.deepEqual(
        [...window.document.querySelectorAll('p')],
        [main, extra],
      );
      await widget.setState({ count: 2 });
      await Promise.resolve();
      assert.equal(main.textContent, '2');
      assert.equal(extra.textContent, '2');
      await widget.unmount();
      assert.equal(window.document.querySelectorAll('p').length, 0);

      const fresh = await window.svelteWidget.createWidget({
        containerSelector: '#widget',
        state: { count: 3 },
      });
      await fresh.mount();
      assert.equal(
        window.document.querySelector('#widget p')?.textContent,
        '3',
      );
      assert.match(window.document.head.textContent, /color:\s*red/);
      await fresh.unmount();

      const failedClient = await window.svelteWidget.createWidget({
        containerSelector: '#widget',
        error: { status: 500 },
      });
      await failedClient.mount();
      assert.equal(
        window.document.querySelector('#widget p')?.textContent,
        'Failed',
      );
      await failedClient.unmount();
    });
  });
});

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
