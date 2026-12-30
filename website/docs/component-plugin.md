---
sidebar_position: 10
title: Component Plugin
description: Learn about the Component plugin - one of Merkur's base plugins
---

# Component plugin

The component plugin is one of the base [Merkur](/) plugins which adds base lifecycle methods and properties to your widget. Other [Merkur plugins](/docs/plugins) can depend on it.

## Installation

The starter already includes this plugin. To add it to an existing project,
run `npm install @merkur/plugin-component`, then add the factory to `$plugins`
before plugins that depend on the component lifecycle.

```javascript
// ./src/widget.js
import { componentPlugin } from '@merkur/plugin-component';

export const widgetProperties = {
  name,
  version,
  $plugins: [componentPlugin],
  // ... other properties
};

```

After that we have `info`, `load`, `bootstrap`, `teardown`, `mount`, `unmount`, `update`, `setState`, `setProps` async methods and `props`, `state`, `assets` properties available on widget.

## Properties

### props

The `props` property defines interface between Merkur widget and your application. It contains data from the application or server which are input for the widget. The data must be stringifiable. You can't directly mutate `props`, use [setProps](/docs/component-plugin#setprops) method instead.

### state

The `state` property contains current internal state of Merkur widget. The data must be stringifiable. You can't directly mutate `state`, use [setState](/docs/component-plugin#setstate) method instead.

### assets

The `assets` property describes scripts, styles, and other widget resources.
In the browser, the host loads the required assets before creating a
registered widget. See [Integration with your app](/docs/integration-with-app).

## Methods

All new available methods are asynchronous and we define their returning value in widget's code.

### info

The `info` method returns information about the widget such as name, version, props, state, assets, containerSelector, etc. It is primary useful for server-side rendering, where we need to collect important values for hydrating the widget in the browser.

```javascript
const { name, version, props, state, assets, containerSelector } = await widget.info();
```

### bootstrap

Each `mount()` call runs `bootstrap` before `load` and the renderer's mount
hook. Use it to connect services or listeners. If the definition is used on
the server as well, keep this hook safe to run without the DOM.

```javascript
export const widgetProperties = {
  name,
  version,
  $plugins: [componentPlugin],
  bootstrap(widget) {
    widget.$dependencies.emitter.on('change', widget.$dependencies.handleChange);
  },
};
```

You can also perform async operations in `bootstrap`, for example initialising a third-party SDK before the widget loads:

```javascript
export const widgetProperties = {
  name,
  version,
  $plugins: [componentPlugin],
  async bootstrap(widget) {
    await widget.$dependencies.analyticsSDK.init({ appId: widget.props.appId });
  },
};
```

### teardown

The `teardown` method is the counterpart to `bootstrap`. Each `unmount()`
call runs it after the renderer's unmount hook completes successfully. Use it
to remove event listeners or disconnect integrations registered in `bootstrap`.

```javascript
export const widgetProperties = {
  name,
  version,
  $plugins: [componentPlugin],
  bootstrap(widget) {
    widget.$dependencies.emitter.on('change', widget.$dependencies.handleChange);
  },
  teardown(widget) {
    widget.$dependencies.emitter.off('change', widget.$dependencies.handleChange);
  },
};
```

The execution order during the widget lifecycle is:

1. `bootstrap` → `load` → `mount`
2. *(widget is active)*
3. `unmount` → `teardown`

### load

Define `load` to return the next state for the widget. The component plugin
calls it before rendering and after `setProps()`. On the first mount, if the
widget already has non-empty state (typically from an SSR response), the
plugin reuses that state instead of calling the `load` hook. An empty state
object does not skip the hook. This is separate from the renderer's choice
to hydrate existing DOM.

For an async `load` that fetches data, install the
[HTTP client plugin](./http-client-plugin.md) with
`npm install @merkur/plugin-http-client` and register it alongside
`componentPlugin`. Replace the example URL with an endpoint that returns a
JSON array and is reachable from both the server and the browser if the
widget runs in both environments.

```javascript
import { componentPlugin } from '@merkur/plugin-component';
import { httpClientPlugin } from '@merkur/plugin-http-client';

export const widgetProperties = {
  name: 'items-widget',
  version: '1.0.0',
  $plugins: [componentPlugin, httpClientPlugin],
  async load(widget) {
    const { response } = await widget.http.request({
      url: 'https://api.example.com/items',
    });
    return { items: response.body };
  },
};
```

### mount

The renderer normally supplies `mount`. On the server, the starter's API
expects `await widget.mount()` to return `{ html, slot }`: a main HTML
string and a map of rendered [slots](/docs/merkur-widget-api#slots).
On the client, await `widget.mount()` before calling state-changing actions.

### unmount

The `unmount` method is the opposite of the `mount` method. On the server it is not used. On the client it must unmount the widget from the DOM and return a promise that resolves when unmounting is complete.

```javascript
export const widgetProperties = {
  name,
  version,
  $plugins: [componentPlugin],
  async unmount(widget) {
    widget.$dependencies.renderer.unmount(widget.container);
  },
};
```

### update

The `update` method is called after changing widget state or props and must update the DOM to reflect the new state.

```javascript
export const widgetProperties = {
  name,
  version,
  $plugins: [componentPlugin],
  async update(widget) {
    const { View } = await widget.$dependencies.viewFactory(widget);
    widget.$dependencies.renderer.update(widget.container, View(widget));
  },
};
```

### setState
The `setState` method is for changing widget state. The method makes shallow copy of the state.

```javascript
console.log(widget.state); // { primitive: 1, object: { key: 'value'} };
await widget.setState({ object: { key: 'value2'} });
console.log(widget.state); // { primitive: 1, object: { key: 'value2'} };
```

You can also pass a **callback function** that receives the current state and returns the partial state to merge. This is useful when the new state depends on the previous value:

```javascript
await widget.setState((state) => ({ count: state.count + 1 }));
```

`setState` waits for pending loads before merging the patch and updating the
view. It does not change state if the widget is unmounted when the patch
would apply. For initial state, return it from `load` instead of calling
`setState` before or during the initial mount. Do not await `setState` from
inside `load`: the setter waits for the load that called it.

### setProps
`setProps` shallow-merges a patch into the current props, runs `load`, then
updates the view. Like `setState`, it also accepts a callback that receives
the current value and returns a patch. Before mount, it queues the change
until after the first render; pass initial props when creating the widget if
the first render needs them.

```javascript
console.log(widget.props); // { pathname: '/'};
await widget.setProps({ pathname: '/detail/1'});
console.log(widget.props); // { pathname: '/detail/1' };
```
