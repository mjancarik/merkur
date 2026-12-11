import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import cliPlugin from '@merkur/esmj-dom/cli';

function cliBuildOptions() {
  const handlers = new Map();
  const emitter = {
    on(eventName, handler) {
      handlers.set(eventName, handler);
    },
  };

  cliPlugin({
    emitter,
    EMITTER_EVENTS: {
      MERKUR_CONFIG: 'merkur-config',
      TASK_BUILD: 'task-build',
    },
  });

  return handlers.get('task-build')({ build: {} });
}

test('configures the package client and server entries', () => {
  const handlers = new Map();
  const emitter = {
    on(eventName, handler) {
      handlers.set(eventName, handler);
    },
  };

  cliPlugin({
    emitter,
    EMITTER_EVENTS: {
      MERKUR_CONFIG: 'merkur-config',
      TASK_BUILD: 'task-build',
    },
  });

  const merkurConfig = {};
  handlers.get('merkur-config')({ merkurConfig });
  assert.match(merkurConfig.defaultEntries.client[0], /entries\/client\.js$/);
  assert.match(merkurConfig.defaultEntries.server[0], /entries\/server\.js$/);
});

for (const jsxDev of [false, true]) {
  test(`builds and runs an @esmj/dom JSX consumer with ${jsxDev ? 'development' : 'production'} runtime`, async () => {
    const dom = new JSDOM(
      '<!doctype html><html><body><div id="app"></div></body></html>',
      { runScripts: 'outside-only' },
    );

    try {
      const result = await build({
        stdin: {
          contents: `import { createEsmjDomWidget } from '@merkur/esmj-dom/client';
import { componentPlugin } from '@merkur/plugin-component';

const widgetFactory = createEsmjDomWidget({
  name: 'esmj-dom-jsx-consumer',
  version: '1',
  containerSelector: '#app',
  state: { label: 'mounted' },
  $plugins: [componentPlugin],
  viewFactory: async (widget) => {
    const label = widget.state.label;

    return {
      View: () => <main><p>{() => label.get()}</p></main>,
    };
  },
});

globalThis.__esmjDomCreateMountedWidget = async () => {
  const widget = await widgetFactory({});
  await widget.mount();
  return widget;
};`,
          loader: 'jsx',
          resolveDir: process.cwd(),
          sourcefile: 'esmj-dom-consumer.jsx',
        },
        ...cliBuildOptions(),
        bundle: true,
        format: 'iife',
        jsxDev,
        logLevel: 'silent',
        platform: 'browser',
        write: false,
      });

      dom.window.eval(result.outputFiles[0].text);
      const widget = await dom.window.__esmjDomCreateMountedWidget();
      const container = dom.window.document.querySelector('#app');
      assert.equal(container.textContent, 'mounted');

      await widget.setState({ label: 'updated' });
      assert.equal(container.textContent, 'updated');

      await widget.unmount();
      assert.equal(container.textContent, '');
    } finally {
      dom.window.close();
    }
  });
}
