/** @jest-environment jsdom */
import { jest } from '@jest/globals';
import { setGlobalMockMethod, toMock } from 'to-mock';
import { createElement, mount, onUnmount } from '@esmj/dom';
import { afterFlush, effect } from '@esmj/signals';
import { componentPlugin } from '@merkur/plugin-component';
import { createEsmjDomWidget } from '@merkur/esmj-dom/client';

setGlobalMockMethod(jest.fn);

let widgetNumber = 0;

function createWidgetFactory(options = {}) {
  widgetNumber += 1;

  return createEsmjDomWidget({
    name: `esmj-dom-test-${widgetNumber}`,
    version: '0.0.0',
    containerSelector: '#main',
    $plugins: [componentPlugin],
    ...options,
  });
}

function trackedView(label, unmounted) {
  return () =>
    createElement(function TrackedView() {
      onUnmount(() => unmounted.push(label));

      return createElement('p', {}, [label]);
    }, {});
}

describe('createEsmjDomWidget', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="main"></div><div id="slot"></div><div id="one"></div><div id="two"></div>';
  });

  it('mounts main and slot views without replacing trees on ordinary updates', async () => {
    const disposed = [];
    const factory = createWidgetFactory({
      viewFactory: async () => ({
        View: trackedView('main view', disposed),
        slot: {
          sidebar: {
            name: 'sidebar',
            View: trackedView('slot view', disposed),
          },
        },
      }),
    });
    const widget = await factory({
      slot: {
        sidebar: {
          name: 'sidebar',
          containerSelector: '#slot',
        },
      },
    });

    await widget.mount();
    expect(document.querySelector('#main').textContent).toBe('main view');
    expect(document.querySelector('#slot').textContent).toBe('slot view');
    const mainRoot = document.querySelector('#main').firstChild;
    const slotRoot = document.querySelector('#slot').firstChild;

    await widget.update();
    expect(disposed).toEqual([]);
    expect(document.querySelector('#main').textContent).toBe('main view');
    expect(document.querySelector('#slot').textContent).toBe('slot view');
    expect(document.querySelector('#main').firstChild).toBe(mainRoot);
    expect(document.querySelector('#slot').firstChild).toBe(slotRoot);

    await widget.unmount();
    expect(disposed).toEqual(['main view', 'slot view']);
    expect(document.querySelector('#main').textContent).toBe('');
    expect(document.querySelector('#slot').textContent).toBe('');
  });

  it('exposes stable state and props signals with plain lifecycle snapshots', async () => {
    let setupWidget;
    let viewWidget;
    let infoWidget;
    let infoArguments;
    let loadWidget;
    let stateSetterInput;
    let propsSetterInput;
    let waitingStateSetterInput;
    const lifecycleCalls = [];
    let loadStarted;
    let finishLoad;
    const loadEntered = new Promise((resolve) => {
      loadStarted = resolve;
    });
    const loadGate = new Promise((resolve) => {
      finishLoad = resolve;
    });
    const factory = createWidgetFactory({
      props: { name: 'before' },
      state: { count: 1, removed: 'present' },
      setup(widget) {
        setupWidget = widget;
        expect(widget.state.count.get()).toBe(1);
        expect(widget.props.name.get()).toBe('before');
        return widget;
      },
      bootstrap(widget) {
        lifecycleCalls.push(['bootstrap', widget]);
      },
      async load(widget) {
        loadWidget = widget;
        lifecycleCalls.push(['load', widget]);
        expect(widget.props.name.get()).toBe('after');
        loadStarted();
        await loadGate;
        return { count: widget.state.count.get() + 1 };
      },
      info(widget, ...args) {
        infoWidget = widget;
        infoArguments = args;
        return { custom: 'retained' };
      },
      viewFactory: async (widget) => {
        viewWidget = widget;
        return {
          View: () =>
            createElement('p', {}, [() => String(widget.state.count.get())]),
        };
      },
    });
    const widget = await factory({});
    const countSignal = widget.state.count;
    const nameSignal = widget.props.name;
    const removedSignal = widget.state.removed;

    expect(widget).toBe(setupWidget);
    expect(widget.state).toHaveProperty('count', countSignal);
    expect(widget.props).toHaveProperty('name', nameSignal);
    expect(countSignal).not.toHaveProperty('set');
    expect(Object.keys(widget.state)).toEqual(['count', 'removed']);

    await widget.mount();
    expect(viewWidget).toBe(widget);
    expect(lifecycleCalls).toEqual([['bootstrap', widget]]);
    const root = document.querySelector('#main').firstChild;
    expect(document.querySelector('#main').textContent).toBe('1');

    await widget.setState((previous) => {
      stateSetterInput = previous;
      return { count: previous.count + 1 };
    });
    expect(stateSetterInput).toEqual({ count: 1, removed: 'present' });
    expect(stateSetterInput.count).not.toHaveProperty('get');
    expect(countSignal.get()).toBe(2);
    expect(document.querySelector('#main').textContent).toBe('2');
    expect(document.querySelector('#main').firstChild).toBe(root);

    const propsUpdate = widget.setProps((previous) => {
      propsSetterInput = previous;
      return { name: 'after' };
    });
    await loadEntered;
    expect(loadWidget).toBe(widget);
    expect(nameSignal.get()).toBe('after');
    const stateUpdateDuringLoad = widget.setState((previous) => {
      waitingStateSetterInput = previous;
      return { count: previous.count + 10 };
    });
    expect(countSignal.get()).toBe(2);
    finishLoad();
    await Promise.all([propsUpdate, stateUpdateDuringLoad]);
    expect(lifecycleCalls).toEqual([
      ['bootstrap', widget],
      ['load', widget],
    ]);
    expect(propsSetterInput).toEqual({ name: 'before' });
    expect(propsSetterInput.name).not.toHaveProperty('get');
    expect(waitingStateSetterInput).toEqual({ count: 3 });
    expect(countSignal.get()).toBe(13);
    expect(removedSignal.get()).toBeUndefined();
    expect(Object.keys(widget.state)).toEqual(['count']);

    widget.state = { count: countSignal.get() };
    expect(removedSignal.get()).toBeUndefined();
    expect(Object.keys(widget.state)).toEqual(['count']);
    widget.state = { count: 4, removed: 'back' };
    expect(widget.state.removed).toBe(removedSignal);
    expect(removedSignal.get()).toBe('back');

    const info = await widget.info('include-context', { extra: true });
    expect(infoWidget).toBe(widget);
    expect(infoArguments).toEqual(['include-context', { extra: true }]);
    expect(info.custom).toBe('retained');
    expect(info.state).toEqual({ count: 4, removed: 'back' });
    expect(info.props).toEqual({ name: 'after' });
    expect(info.state.count).not.toHaveProperty('get');
    expect(info.props.name).not.toHaveProperty('get');

    await widget.unmount();
    expect(document.querySelector('#main').textContent).toBe('');
    await widget.mount();
    expect(widget.state.count).toBe(countSignal);
    expect(widget.state.removed).toBe(removedSignal);
    expect(document.querySelector('#main').textContent).toBe('4');
    await widget.unmount();
  });

  it('preserves signal accessors when setup returns a spread widget copy', async () => {
    let setupWidget;
    let setupCountSignal;
    let createWidget;
    let viewWidget;
    const factory = createWidgetFactory({
      props: { label: 'initial' },
      state: { count: 1 },
      setup(widget) {
        setupWidget = widget;
        setupCountSignal = widget.state.count;
        return { ...widget, setupCopy: true };
      },
      create(widget) {
        createWidget = widget;
        return widget;
      },
      viewFactory: async (widget) => {
        viewWidget = widget;
        const count = widget.state.count;

        return {
          View: () => createElement('p', {}, [() => String(count.get())]),
        };
      },
    });
    const widget = await factory({});

    expect(widget).toBe(createWidget);
    expect(widget).not.toBe(setupWidget);
    expect(widget.state.count).toBe(setupCountSignal);
    expect(widget.state.count.get()).toBe(1);

    await widget.mount();
    expect(viewWidget).toBe(widget);
    await widget.setState({ count: 2 });
    expect(document.querySelector('#main').textContent).toBe('2');
    await widget.unmount();
  });

  it("unwraps this widget's handles in mixed state assignments", async () => {
    const factory = createWidgetFactory({
      state: { count: 1 },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});
    const countHandle = widget.state.count;
    const userValue = { get: () => 99 };

    widget.state = {
      ...widget.state,
      extra: 2,
      mirror: countHandle,
      payload: userValue,
    };

    expect(widget.state.count).toBe(countHandle);
    expect(countHandle.get()).toBe(1);
    expect(widget.state.extra.get()).toBe(2);
    expect(widget.state.mirror.get()).toBe(1);
    expect(widget.state.payload.get()).toBe(userValue);
    const info = await widget.info();
    expect(info.state).toEqual({
      count: 1,
      extra: 2,
      mirror: 1,
      payload: userValue,
    });
    expect(info.state.count).not.toHaveProperty('get');
    expect(info.state.payload).toBe(userValue);
    await widget.unmount();
  });

  it('unwraps mixed signal records when setup returns a copied widget', async () => {
    let countHandle;
    const factory = createWidgetFactory({
      state: { count: 1 },
      setup(widget) {
        countHandle = widget.state.count;
        return {
          ...widget,
          state: { ...widget.state, extra: 2 },
        };
      },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});

    expect(widget.state.count).toBe(countHandle);
    expect(countHandle.get()).toBe(1);
    expect(widget.state.extra.get()).toBe(2);
    const info = await widget.info();
    expect(info.state).toEqual({ count: 1, extra: 2 });
    expect(info.state.count).not.toHaveProperty('get');
    await widget.unmount();
  });

  it('preserves signals across plugin and user create widget replacements', async () => {
    let setupWidget;
    let setupCountSignal;
    let pluginCreateInput;
    let pluginCreateCopy;
    let userCreateInput;
    let finalCreateCopy;
    let bootstrapWidget;
    let viewWidget;
    const replacingPlugin = () => ({
      create(widget) {
        pluginCreateInput = widget;
        pluginCreateCopy = { ...widget, pluginCopy: true };
        return pluginCreateCopy;
      },
    });
    const factory = createWidgetFactory({
      $plugins: [componentPlugin, replacingPlugin],
      state: { count: 1 },
      setup(widget) {
        setupWidget = widget;
        setupCountSignal = widget.state.count;
        return widget;
      },
      create(widget) {
        userCreateInput = widget;
        finalCreateCopy = { ...widget, userCreateCopy: true };
        return finalCreateCopy;
      },
      bootstrap(widget) {
        bootstrapWidget = widget;
      },
      viewFactory: async (widget) => {
        viewWidget = widget;
        const count = widget.state.count;

        return {
          View: () => createElement('p', {}, [() => String(count.get())]),
        };
      },
    });
    const widget = await factory({});

    expect(pluginCreateInput).toBe(setupWidget);
    expect(userCreateInput).toBe(pluginCreateCopy);
    expect(widget).toBe(finalCreateCopy);
    expect(widget.state.count).toBe(setupCountSignal);

    await widget.mount();
    expect(bootstrapWidget).toBe(widget);
    expect(viewWidget).toBe(widget);
    await widget.setState({ count: 2 });
    expect(document.querySelector('#main').textContent).toBe('2');
    await widget.unmount();
  });

  it('state snapshots inside effects do not subscribe the effect to every key', async () => {
    const factory = createWidgetFactory({
      state: { count: 1, title: 'stable' },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});
    let executions = 0;

    await widget.mount();
    const dispose = effect(() => {
      executions += 1;
      if (executions === 1) {
        widget.setState({ count: 1 });
      }
    });

    await afterFlush();
    await widget.setState({ title: 'updated' });
    await afterFlush();
    dispose();

    expect(executions).toBe(1);
    await widget.unmount();
  });

  it('a captured key handle remains reactive when removed and re-added', async () => {
    let countHandle;
    const factory = createWidgetFactory({
      state: { count: 1 },
      viewFactory: async (widget) => {
        countHandle = widget.state.count;

        return {
          View: () => createElement('p', {}, [() => String(countHandle.get())]),
        };
      },
    });
    const widget = await factory({});

    await widget.mount();
    expect(document.querySelector('#main').textContent).toBe('1');

    widget.state = { other: true };
    await afterFlush();
    expect(countHandle.get()).toBeUndefined();
    expect(widget.state.count).toBeUndefined();
    expect(Object.keys(widget.state)).toEqual(['other']);
    expect(document.querySelector('#main').textContent).toBe('undefined');

    widget.state = { count: 2 };
    await afterFlush();
    expect(widget.state.count).toBe(countHandle);
    expect(countHandle.get()).toBe(2);
    expect(document.querySelector('#main').textContent).toBe('2');
    await widget.unmount();
  });

  it('retries rendering after the dependency mount call throws', async () => {
    const factory = createWidgetFactory({
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['retried']),
      }),
    });
    const widget = await factory({});
    const dependencies = toMock({ mount });
    dependencies.mount.mockImplementation(mount).mockImplementationOnce(() => {
      throw new Error('mount failed');
    });
    widget.$dependencies.mount = dependencies.mount;

    await expect(widget.mount()).rejects.toThrow('mount failed');
    await widget.mount();

    expect(dependencies.mount).toHaveBeenCalledTimes(2);
    expect(document.querySelector('#main').textContent).toBe('retried');
    await widget.unmount();
  });

  it('a default undefined load result replaces state with an empty snapshot', async () => {
    const factory = createWidgetFactory({
      props: { label: 'before' },
      state: { count: 1 },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});
    const countSignal = widget.state.count;

    await widget.mount();
    expect(countSignal.get()).toBe(1);

    await widget.setProps({ label: 'after' });

    expect(countSignal.get()).toBeUndefined();
    expect(Object.keys(widget.state)).toEqual([]);
    await widget.unmount();
  });

  it('rejects invalid info results instead of replacing them with empty snapshots', async () => {
    const factory = createWidgetFactory({
      info() {
        return 42;
      },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});

    await expect(widget.info()).rejects.toMatchObject({
      name: 'TypeError',
      message: 'info must be a plain object',
    });
    await widget.unmount();
  });

  it.each([[undefined], [null]])(
    'treats nullish info results as empty snapshots',
    async (infoResult) => {
      const factory = createWidgetFactory({
        props: { label: 'initial' },
        state: { count: 1 },
        info() {
          return infoResult;
        },
        viewFactory: async () => ({
          View: () => createElement('p', {}, ['ready']),
        }),
      });
      const widget = await factory({});

      await expect(widget.info()).resolves.toMatchObject({
        props: { label: 'initial' },
        state: { count: 1 },
      });
      await widget.unmount();
    },
  );

  it('rejects asynchronous view results instead of rendering Promise text', async () => {
    const factory = createWidgetFactory({
      viewFactory: async () => ({
        View: () => Promise.resolve(createElement('p', {}, ['async view'])),
      }),
    });
    const widget = await factory({});

    await expect(widget.mount()).rejects.toMatchObject({
      name: 'TypeError',
      message:
        'Views must return synchronously; asynchronous views are not supported.',
    });
    expect(document.querySelector('#main').textContent).not.toBe(
      '[object Promise]',
    );
    await widget.unmount();
  });

  it.each([[42], ['invalid'], [[]]])(
    'rejects non-record state assignments without clearing existing state',
    async (invalidState) => {
      const factory = createWidgetFactory({
        state: { count: 1 },
        viewFactory: async () => ({
          View: () => createElement('p', {}, ['ready']),
        }),
      });
      const widget = await factory({});
      const countSignal = widget.state.count;

      await expect(() => {
        widget.state = invalidState;
      }).toThrow('state must be a plain object, null, or undefined');
      expect(countSignal.get()).toBe(1);

      widget.state = null;
      expect(countSignal.get()).toBeUndefined();
      expect(Object.keys(widget.state)).toEqual([]);
      await widget.unmount();
    },
  );

  it('preserves suspended props, hydration skipping, and unmounted state updates', async () => {
    let loadCalls = 0;
    const factory = createWidgetFactory({
      props: { label: 'initial' },
      state: { count: 1 },
      load(widget) {
        loadCalls += 1;
        return { count: widget.state.count.get() + 1 };
      },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});
    const labelSignal = widget.props.label;
    const countSignal = widget.state.count;

    await widget.setProps({ label: 'queued' });
    await widget.setState({ count: 9 });
    expect(labelSignal.get()).toBe('initial');
    expect(countSignal.get()).toBe(1);
    expect(loadCalls).toBe(0);

    await widget.mount();
    expect(labelSignal.get()).toBe('queued');
    expect(countSignal.get()).toBe(2);
    expect(loadCalls).toBe(1);

    await widget.unmount();
    await widget.setState({ count: 7 });
    expect(countSignal.get()).toBe(2);
  });

  it('propagates component load errors and remains usable afterward', async () => {
    const loadError = new Error('load failed');
    const factory = createWidgetFactory({
      props: { label: 'initial' },
      state: { count: 1 },
      load() {
        throw loadError;
      },
      viewFactory: async () => ({
        View: () => createElement('p', {}, ['ready']),
      }),
    });
    const widget = await factory({});
    const labelSignal = widget.props.label;
    const countSignal = widget.state.count;

    await widget.mount();
    await expect(widget.setProps({ label: 'updated' })).rejects.toBe(loadError);
    expect(labelSignal.get()).toBe('updated');

    await widget.setState({ count: 2 });
    expect(countSignal.get()).toBe(2);
    await widget.unmount();
  });

  it('renders ErrorView when the widget reports an error', async () => {
    const disposed = [];
    const factory = createWidgetFactory({
      error: { status: 500 },
      viewFactory: async () => ({
        View: trackedView('normal view', disposed),
        ErrorView: trackedView('error view', disposed),
      }),
    });
    const widget = await factory({});

    await widget.mount();
    expect(document.querySelector('#main').textContent).toBe('error view');

    await widget.unmount();
    expect(disposed).toEqual(['error view']);
  });

  it('recovers after ErrorView mounting clears the previous root then throws', async () => {
    const disposed = [];
    let failErrorView = false;
    const factory = createWidgetFactory({
      error: { status: 0 },
      viewFactory: async () => ({
        View: trackedView('normal view', disposed),
        ErrorView: () =>
          createElement(function ErrorViewComponent() {
            if (failErrorView) {
              throw new Error('error component failed');
            }

            return createElement('p', {}, ['error view']);
          }, {}),
      }),
    });
    const widget = await factory({});

    await widget.mount();
    expect(document.querySelector('#main').textContent).toBe('normal view');

    failErrorView = true;
    widget.error.status = 500;
    await expect(widget.update()).rejects.toThrow('error component failed');
    expect(document.querySelector('#main').textContent).toBe('');

    failErrorView = false;
    widget.error.status = 0;
    await widget.update();
    expect(document.querySelector('#main').textContent).toBe('normal view');
    expect(disposed).toEqual(['normal view']);
    await widget.unmount();
  });

  it('disposes the previously owned target when its selector resolves to a new element', async () => {
    const disposed = [];
    const factory = createWidgetFactory({
      viewFactory: async () => ({
        View: trackedView('target view', disposed),
      }),
    });
    const widget = await factory({});
    const oldContainer = document.querySelector('#main');

    await widget.mount();

    oldContainer.remove();
    const replacement = document.createElement('div');
    replacement.id = 'main';
    document.body.appendChild(replacement);

    await widget.update();
    expect(disposed).toEqual(['target view']);
    expect(oldContainer.textContent).toBe('');
    expect(replacement.textContent).toBe('target view');

    await widget.unmount();
    expect(disposed).toEqual(['target view', 'target view']);
  });

  it('tracks and unmounts each widget container independently', async () => {
    const disposed = [];
    const factory = createWidgetFactory({
      viewFactory: async () => ({
        View: trackedView('isolated view', disposed),
      }),
    });
    const first = await factory({ containerSelector: '#one' });
    const second = await factory({ containerSelector: '#two' });

    await first.mount();
    await second.mount();
    await first.unmount();

    expect(document.querySelector('#one').textContent).toBe('');
    expect(document.querySelector('#two').textContent).toBe('isolated view');
    expect(disposed).toEqual(['isolated view']);

    await second.unmount();
    expect(disposed).toEqual(['isolated view', 'isolated view']);
  });

  it('a failed error view preserves mounted slots for the later unmount', async () => {
    const disposed = [];
    let shouldFailErrorView = false;
    const factory = createWidgetFactory({
      error: { status: 0 },
      viewFactory: async () => ({
        View: trackedView('main view', disposed),
        ErrorView: () => {
          if (shouldFailErrorView) {
            throw new Error('error view failed');
          }

          return trackedView('error view', disposed)();
        },
        slot: {
          sidebar: {
            name: 'sidebar',
            View: trackedView('slot view', disposed),
          },
        },
      }),
    });
    const widget = await factory({
      slot: {
        sidebar: {
          name: 'sidebar',
          containerSelector: '#slot',
        },
      },
    });

    await widget.mount();
    shouldFailErrorView = true;
    widget.error.status = 500;

    await expect(widget.update()).rejects.toThrow('error view failed');
    expect(document.querySelector('#slot').textContent).toBe('slot view');
    expect(disposed).toEqual([]);

    await widget.unmount();
    expect(disposed).toEqual(['main view', 'slot view']);
    expect(document.querySelector('#main').textContent).toBe('');
    expect(document.querySelector('#slot').textContent).toBe('');
  });
});
