import { EventEmitter } from 'node:events';
import { jest } from '@jest/globals';
import { setGlobalMockMethod, toMock } from 'to-mock';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import cliPlugin from '@merkur/esmj-dom/cli';

setGlobalMockMethod(jest.fn);

describe('ESMJ DOM CLI plugin', () => {
  let handlers;

  beforeEach(() => {
    const emitter = toMock({ on: EventEmitter.prototype.on });
    cliPlugin({
      emitter,
      EMITTER_EVENTS: {
        MERKUR_CONFIG: 'merkur-config',
        TASK_BUILD: 'task-build',
      },
    });
    handlers = new Map(emitter.on.mock.calls);
  });

  it('should configure the client and server entries', () => {
    const merkurConfig = {};
    handlers.get('merkur-config')({ merkurConfig });
    const { client, server } = merkurConfig.defaultEntries;
    expect(client[0]).toMatch(/entries\/client\.js$/);
    expect(server[0]).toMatch(/entries\/server\.js$/);
  });

  it.each([
    ['production', false],
    ['development', true],
  ])('should run JSX with the %s runtime', async (_, jsxDev) => {
    const result = await build({
      entryPoints: ['./src/__tests__/consumer.jsx'],
      ...handlers.get('task-build')({ build: {} }),
      bundle: true,
      format: 'iife',
      jsxDev,
      logLevel: 'silent',
      platform: 'browser',
      write: false,
    });
    const dom = new JSDOM('<div id="app"></div>', {
      runScripts: 'outside-only',
    });
    try {
      dom.window.eval(result.outputFiles[0].text);
      const widget = await dom.window.createMountedWidget();
      const container = dom.window.document.querySelector('#app');
      expect(container.textContent).toBe('mounted');

      await widget.setState({ label: 'updated' });
      expect(container.textContent).toBe('updated');

      await widget.unmount();
      expect(container.textContent).toBe('');
    } finally {
      dom.window.close();
    }
  });
});
