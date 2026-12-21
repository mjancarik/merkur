'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { JSDOM } = require('jsdom');

async function withTempDirectory(callback) {
  const directory = fs.mkdtempSync(
    path.join(__dirname, '.tmp-published-output-smoke-'),
  );
  try {
    return await callback(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

async function withDom(callback) {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body></body></html>',
    {
      url: 'https://published-output-smoke.invalid/',
      runScripts: 'outside-only',
    },
  );
  const names = [
    'window',
    'document',
    'HTMLElement',
    'customElements',
    'DocumentFragment',
    'Node',
    'Element',
  ];
  const previous = new Map(
    names.map((name) => [
      name,
      Object.getOwnPropertyDescriptor(globalThis, name),
    ]),
  );

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.customElements = dom.window.customElements;
  globalThis.DocumentFragment = dom.window.DocumentFragment;
  globalThis.Node = dom.window.Node;
  globalThis.Element = dom.window.Element;

  try {
    return await callback(dom.window);
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) {
        Object.defineProperty(globalThis, name, descriptor);
      } else {
        delete globalThis[name];
      }
    }
    dom.window.close();
  }
}

async function withMerkurRegistry(callback) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, '__merkur__');
  delete globalThis.__merkur__;
  try {
    return await callback();
  } finally {
    delete globalThis.__merkur__;
    if (previous) {
      Object.defineProperty(globalThis, '__merkur__', previous);
    }
  }
}

function assertCoreBehavior(core) {
  assert.equal(
    core.isFunction(() => {}),
    true,
  );
  assert.equal(core.isFunction({}), false);

  const target = { retained: 1 };
  assert.equal(
    core.assignMissingKeys(target, { retained: 2, added: 3 }),
    target,
  );
  assert.deepEqual(target, { retained: 1, added: 3 });
}

async function assertEventEmitterBehavior(core, eventEmitter) {
  const widget = await core.createMerkurWidget({
    name: 'published-output-smoke',
    version: '1',
    $plugins: [eventEmitter.eventEmitterPlugin],
  });

  const received = [];
  const listener = (emitter, value) => received.push([emitter, value]);
  widget.on('smoke', listener);
  widget.emit('smoke', 'first');
  widget.off('smoke', listener);
  widget.emit('smoke', 'after unsubscribe');

  assert.deepEqual(received, [[widget, 'first']]);
}

async function assertIntegrationBehavior(integration) {
  await withDom(async () => {
    const root = document.head;
    const styles = await integration.loadStyleAssets(
      [
        {
          type: 'inlineStyle',
          name: 'smoke-style',
          source: '.smoke{color:red}',
        },
      ],
      root,
    );
    const scripts = await integration.loadScriptAssets(
      [
        {
          type: 'inlineScript',
          name: 'smoke-script',
          source: 'window.smoke=1',
        },
      ],
      root,
    );
    const json = await integration.loadJsonAssets(
      [{ type: 'inlineJson', name: 'smoke-json', source: { value: 3 } }],
      root,
    );

    assert.equal(styles[0].element.textContent, '.smoke{color:red}');
    assert.equal(styles[0].element.dataset.merkurAssetName, 'smoke-style');
    assert.equal(scripts[0].element.textContent, 'window.smoke=1');
    assert.equal(scripts[0].element.dataset.merkurAssetName, 'smoke-script');
    assert.equal(json[0].element.textContent, '{"value":3}');
    assert.equal(json[0].element.type, 'application/json');
  });
}

async function assertLegacyIntegrationBehavior(integration) {
  await withDom(async () => {
    const root = document.head;
    const styles = await integration.loadStyleAssets(
      [
        {
          type: 'inlineStyle',
          name: 'legacy-style',
          source: '.legacy{color:blue}',
        },
      ],
      root,
    );
    const scripts = await integration.loadScriptAssets(
      [
        {
          type: 'inlineScript',
          name: 'legacy-script',
          source: 'window.legacy=1',
        },
      ],
      root,
    );
    assert.deepEqual(styles, [undefined]);
    assert.deepEqual(scripts, [undefined]);
    assert.equal(
      root.querySelector('style').textContent,
      '.legacy{color:blue}',
    );
    assert.equal(root.querySelector('script').textContent, 'window.legacy=1');
  });
}

async function assertLegacyComponentBehavior(component) {
  const widget = { $in: {} };
  const result = await component.componentPlugin().setup(widget, {
    name: 'legacy-component',
    version: '1',
    custom: true,
  });
  assert.equal(result.name, 'legacy-component');
  assert.equal(result.custom, true);
  assert.deepEqual(result.props, {});
  assert.deepEqual(result.state, {});
  assert.equal(result.$in.component.isMounted, false);
  assert.deepEqual(result.$in.component.suspendedTasks, []);
  assert.equal(typeof result.mount, 'function');
  assert.equal(typeof result.$in.component.lifeCycle, 'object');
}

async function assertCustomElementBehavior(customElement) {
  const merged = customElement.deepMerge(
    { settings: { mode: 'safe' }, list: ['first'] },
    { settings: { enabled: true }, list: ['second'] },
  );
  assert.deepEqual(merged, {
    settings: { mode: 'safe', enabled: true },
    list: ['first', 'second'],
  });

  await withDom(() => {
    const element = customElement.registerCustomElement({
      widgetDefinition: { name: 'merkur-smoke-element' },
      observedAttributes: ['data-value'],
    });
    assert.equal(element, customElements.get('merkur-smoke-element'));
    assert.deepEqual(element.observedAttributes, ['data-value']);
  });
}

function assertReactBehavior(reactIntegration) {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const widgetProperties = {
    name: 'smoke-widget',
    version: '1',
    containerSelector: '.smoke',
    html: '<b>published output</b>',
    assets: [],
    slot: {},
  };
  assert.equal(
    renderToStaticMarkup(
      React.createElement(reactIntegration.MerkurWidget, { widgetProperties }),
    ),
    '<div class="smoke"><b>published output</b></div>',
  );
}

async function assertComponentBehavior(component) {
  const viewFactory = component.createViewFactory(async () => ({
    View: () => 'main',
    title: 'smoke',
    slotFactories: [
      async () => ({ name: 'header', View: () => 'header' }),
      async () => ({ name: 'footer', View: () => 'footer' }),
    ],
  }));
  const view = await viewFactory({});
  assert.equal(view.title, 'smoke');
  assert.equal(view.View(), 'main');
  assert.equal(view.slot.header.View(), 'header');
  assert.equal(view.slot.footer.View(), 'footer');
}

async function assertComponentHelperBehavior(helpers) {
  const widget = {
    containerSelector: null,
    container: { id: 'smoke-container' },
    slot: {},
    $in: { component: { resolvedViews: new Map() } },
  };
  const viewFactory = async () => ({ View: () => 'view' });
  let actualView;
  await helpers.mapViews(widget, viewFactory, (view) => {
    actualView = view;
  });
  assert.equal(actualView.View(), 'view');
  assert.equal(actualView.container, widget.container);
  assert.equal(actualView.isSlot, false);
  assert.equal(widget.$in.component.resolvedViews.has(viewFactory), true);
}

async function assertCssScramblerBehavior(cssScrambler) {
  assert.equal(cssScrambler.numberToCssClass(0), 'a');
  assert.equal(cssScrambler.numberToCssClass(1), 'b');

  const widget = { $in: {} };
  const plugin = cssScrambler.cssScramblePlugin();
  await plugin.setup(widget, {
    classnameHashtable: ['hash', ['layout'], ['panel']],
  });
  assert.equal(widget.cn(widget, 'layout-panel'), 'a_a_hash');
}

function assertErrorBehavior(errorPlugin) {
  const error = new errorPlugin.GenericError('smoke error', {
    status: 422,
    url: '/smoke',
  });
  assert.equal(error.message, 'smoke error');
  assert.equal(error.status, 422);
  assert.equal(error.params.url, '/smoke');

  const events = [];
  const widget = {
    error: {},
    emit: (...args) => events.push(args),
  };
  errorPlugin.setErrorInfo(widget, error);
  assert.equal(widget.error.status, 422);
  assert.equal(widget.error.message, 'smoke error');
  assert.equal(events[0][0], errorPlugin.ERROR_EVENTS.ERROR);
}

async function assertGraphqlBehavior(graphqlClient) {
  const { parse } = require('graphql');
  let request;
  const widget = {
    $in: { httpClient: {} },
    http: {
      async request(value) {
        request = value;
        return {
          response: {
            body: {
              data: {
                user: { __typename: 'SmokeUser', id: '42' },
              },
            },
          },
        };
      },
    },
  };
  const plugin = graphqlClient.graphqlClientPlugin();
  await plugin.setup(widget);
  await plugin.create(widget);
  graphqlClient.setEndpointUrl(widget, '/graphql');
  class SmokeUser {
    static entityType = 'SmokeUser';

    constructor(value) {
      Object.assign(this, value);
    }
  }
  graphqlClient.setEntityClasses(widget, [SmokeUser]);

  const response = await widget.graphql.request(parse('query { user { id } }'));
  assert.equal(request.url, '/graphql');
  assert.match(request.body.query, /__typename/);
  assert.ok(response.user instanceof SmokeUser);
  assert.equal(response.user.id, '42');
}

function assertLegacyGraphqlBehavior(graphqlClient) {
  const widget = {
    $in: { graphqlClient: { endpointUrl: '', entityClasses: {} } },
  };
  graphqlClient.setEndpointUrl(widget, '/legacy-graphql');
  class LegacyEntity {
    static entityType = 'LegacyType';
  }
  graphqlClient.setEntityClasses(widget, [LegacyEntity]);
  assert.equal(widget.$in.graphqlClient.endpointUrl, '/legacy-graphql');
  assert.equal(widget.$in.graphqlClient.entityClasses.LegacyType, LegacyEntity);
}

function assertLegacyErrorBehavior(errorPlugin) {
  const error = new errorPlugin.GenericError('legacy smoke', {
    status: 409,
    url: '/legacy',
  });
  assert.equal(error.status, 409);
  assert.equal(error.message, 'legacy smoke');
  assert.equal(error.params.url, '/legacy');
  assert.equal(errorPlugin.ERROR_EVENTS.ERROR, '@merkur/plugin-error.error');
}

async function assertHttpCacheBehavior(httpCache) {
  assert.equal(
    httpCache.getCacheKey({
      method: 'GET',
      url: '/items',
      query: { page: 2 },
    }),
    'GET:/items?{"page":2}',
  );
  assert.equal(
    httpCache.getCacheKey({
      method: 'POST',
      url: '/items',
      body: { value: 3 },
    }),
    'POST:/items?{"value":3}',
  );

  const request = {
    method: 'GET',
    url: '/items',
    query: { page: 2 },
    useCache: true,
    ttl: 5000,
  };
  const response = {
    body: { values: [1, 2] },
    headers: new Headers(),
    ok: true,
    status: 200,
  };
  const widget = { $in: { httpClient: { cache: new Map() } } };
  await httpCache
    .cacheInTransformer()
    .transformResponse(widget, request, response);
  const key = httpCache.getCacheKey(request);
  const cachedEntry = widget.$in.httpClient.cache.get(key);
  assert.deepEqual(cachedEntry.value.body, { values: [1, 2] });
  widget.httpCache = {
    get: (cacheKey) => widget.$in.httpClient.cache.get(cacheKey)?.value,
  };
  const [, cachedResponse] = await httpCache
    .cacheOutTransformer()
    .transformRequest(widget, request, null);
  assert.equal(cachedResponse.cached, true);
}

async function assertHttpClientBehavior(httpClient) {
  const [request] = await httpClient.transformQuery().transformRequest(
    {},
    {
      baseUrl: 'https://example.test/',
      path: '/items',
      query: { search: 'a b' },
    },
    null,
  );
  assert.equal(request.url, 'https://example.test/items?search=a%20b');

  const [bodyRequest] = await httpClient
    .transformBody()
    .transformRequest(
      {},
      { method: 'POST', body: { value: 3 }, headers: new Headers() },
      null,
    );
  assert.equal(bodyRequest.body, '{"value":3}');
  assert.equal(bodyRequest.headers.get('content-type'), 'application/json');
}

async function assertLegacyHttpClientBehavior(httpClient) {
  const [request] = await httpClient.transformQuery().transformRequest(
    {},
    {
      baseUrl: 'https://legacy.test',
      path: '/search',
      query: { term: 'a b' },
    },
    null,
  );
  assert.equal(request.url, 'https://legacy.test/search?term=a%20b');
}

async function assertRouterBehavior(router) {
  const widget = { $in: { router: { options: {} } }, $dependencies: {} };
  router.createRouter(
    widget,
    [
      {
        path: '/items/:id',
        name: 'item',
        action: ({ params }) => params,
      },
    ],
    {},
  );
  const result = await widget.$dependencies.router.resolve('/items/42');
  assert.equal(result.id, '42');
  assert.equal(widget.$dependencies.link('item', { id: 42 }), '/items/42');
}

async function assertSessionStorageBehavior(sessionStoragePlugin) {
  await withDom(async () => {
    const widget = {
      name: 'smoke-widget',
      version: '1',
      $in: {},
      $dependencies: {},
    };
    const plugin = sessionStoragePlugin.sessionStoragePlugin();
    await plugin.setup(widget);
    await plugin.create(widget);

    assert.equal(widget.sessionStorage.set('value', { count: 2 }), true);
    assert.deepEqual(widget.sessionStorage.get('value'), { count: 2 });
    assert.equal(widget.sessionStorage.delete('value'), true);
    assert.equal(widget.sessionStorage.get('value'), undefined);
  });
}

async function assertValidationBehavior(core, component, validation) {
  const propsSchema = {
    safeParse(props) {
      return typeof props.count === 'number'
        ? { success: true, data: { ...props, count: props.count } }
        : { success: false, error: new Error('count must be a number') };
    },
  };
  const widget = await core.createMerkurWidget({
    name: 'validation-smoke',
    version: '1',
    props: { count: 1 },
    $plugins: [
      component.componentPlugin,
      validation.validationPlugin({ props: propsSchema }),
    ],
    mount: () => 'mounted',
  });

  assert.equal(await widget.mount(), 'mounted');
  await widget.setProps({ count: 2 });
  assert.equal(widget.props.count, 2);
  await assert.rejects(
    widget.setProps({ count: 'invalid' }),
    /count must be a number/,
  );
}

async function assertStorybookBehavior(storybook) {
  await withDom(() => {
    const widget = { message: 'initial' };
    const renderer = storybook.createVanillaRenderer();
    const container = renderer.render(
      { component: (value) => `<p>${value.message}</p>` },
      { loaded: { widget } },
    );
    assert.equal(container.innerHTML, '<p>initial</p>');

    widget.message = 'updated';
    renderer.update(widget);
    assert.equal(container.innerHTML, '<p>updated</p>');
  });
}

async function assertLegacyStorybookBehavior(storybook) {
  const loader = storybook.createWidgetLoader({
    widgetProperties: { name: 'legacy-story', version: '1' },
  });
  assert.deepEqual(await loader({ story: 'smoke', args: {} }), {
    widget: null,
  });
}

async function assertAdapterServerBehavior(adapter, packageName, component) {
  const name = `smoke-${packageName.split('/').pop()}`;
  let viewFactory;
  if (packageName === '@merkur/preact') {
    const { h } = require('preact');
    viewFactory = async (widget) => ({
      View: () => h('p', null, widget.props.label),
    });
  } else if (packageName === '@merkur/svelte') {
    const { compile } = require('svelte/compiler');
    const { js } = compile(
      '<script>export let props;</script><p>{props.label}</p>',
      { generate: 'server' },
    );
    const View = await withTempDirectory(async (directory) => {
      const file = path.join(directory, 'view.mjs');
      fs.writeFileSync(file, js.code);
      return (await import(pathToFileURL(file))).default;
    });
    viewFactory = async () => ({ View });
  } else {
    viewFactory = async (widget) => ({
      View: () => `<p>${widget.props.label}</p>`,
    });
  }

  const createWidget = adapter[
    packageName === '@merkur/preact'
      ? 'createPreactWidget'
      : packageName === '@merkur/svelte'
        ? 'createSvelteWidget'
        : 'createUHtmlWidget'
  ]({
    name,
    version: '1',
    $plugins: [component.componentPlugin],
    viewFactory,
  });
  const widget = await createWidget({ props: { label: 'SSR output' } });
  const mountResult = await widget.mount();
  if (packageName === '@merkur/svelte') {
    await withDom((window) => {
      window.document.body.innerHTML = mountResult.html;
      assert.equal(
        window.document.querySelector('p')?.textContent,
        'SSR output',
      );
    });
  } else {
    assert.equal(mountResult.html, '<p>SSR output</p>');
  }
}

async function assertAdapterClientBehavior(adapter, packageName) {
  await withMerkurRegistry(() => {
    const name = `smoke-${packageName.split('/').pop()}-client`;
    const factoryName =
      packageName === '@merkur/preact'
        ? 'createPreactWidget'
        : packageName === '@merkur/svelte'
          ? 'createSvelteWidget'
          : 'createUHtmlWidget';
    const widgetFactory = adapter[factoryName]({
      name,
      version: '1',
      viewFactory: async () => ({ View: () => 'client view' }),
    });

    assert.equal(typeof widgetFactory, 'function');
    assert.equal(globalThis.__merkur__.isRegistered(name), true);
  });
}

let esmjDomSmokeNumber = 0;

async function assertEsmjDomClientBehavior(adapter) {
  await withMerkurRegistry(() => {
    esmjDomSmokeNumber += 1;
    const name = `published-output-esmj-dom-${esmjDomSmokeNumber}`;
    const widgetFactory = adapter.createEsmjDomWidget({
      name,
      version: '1',
      viewFactory: async () => ({ View: () => 'client view' }),
    });

    assert.equal(typeof widgetFactory, 'function');
    assert.equal(globalThis.__merkur__.isRegistered(name), true);
  });
}

async function assertEsmjDomServerBehavior(adapter) {
  const createWidget = adapter.createEsmjDomWidget({
    name: 'published-output-esmj-dom-server',
    version: '1',
    viewFactory: async () => ({ View: () => 'unused' }),
  });

  await assert.rejects(createWidget({}), /client-only/);
}

module.exports = {
  assertAdapterClientBehavior,
  assertAdapterServerBehavior,
  assertComponentBehavior,
  assertComponentHelperBehavior,
  assertCoreBehavior,
  assertCssScramblerBehavior,
  assertCustomElementBehavior,
  assertErrorBehavior,
  assertEsmjDomClientBehavior,
  assertEsmjDomServerBehavior,
  assertEventEmitterBehavior,
  assertGraphqlBehavior,
  assertHttpCacheBehavior,
  assertHttpClientBehavior,
  assertIntegrationBehavior,
  assertLegacyComponentBehavior,
  assertLegacyErrorBehavior,
  assertLegacyGraphqlBehavior,
  assertLegacyHttpClientBehavior,
  assertLegacyIntegrationBehavior,
  assertLegacyStorybookBehavior,
  assertReactBehavior,
  assertRouterBehavior,
  assertSessionStorageBehavior,
  assertStorybookBehavior,
  assertValidationBehavior,
  withDom,
  withMerkurRegistry,
  withTempDirectory,
};
