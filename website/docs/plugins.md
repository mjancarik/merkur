---
sidebar_position: 9
title: Plugins
description: Learn how to extend Merkur with custom plugins
---

import PluginCatalogue from '@site/src/components/PluginCatalogue';

# Plugins

Merkur is a small, **extensible** library. Its plugins add methods and behavior to a widget. The starter template installs the component, error, and event-emitter packages by default. The error plugin depends on the component and event-emitter plugins; keep it after them in `$plugins`.

## Official plugins

<PluginCatalogue />

## Server and browser behavior

- **Component:** `mount` is used on both server and client. It returns an HTML
  string on the server and mounts the widget in the browser; `unmount` is a
  browser-side operation. See the [component guide](/docs/component-plugin).
- **Router:** server route resolution uses `widget.props.pathname`. Route
  `activate` and `deactivate` hooks run only in the browser. See the
  [router guide](/docs/router-plugin).
- **Session storage:** it uses native `window.sessionStorage`. When that
  browser API is unavailable, `get` returns `null` and `set`/`delete` return
  `false`. See the [session storage guide](/docs/session-storage-plugin).
- **Select (Preact):** its provider and hook are Preact APIs; it is not a
  framework-neutral state hook. See the [select guide](/docs/select-plugin).
- **HTTP client and cache:** the client uses the runtime's Fetch API. Transfer
  of the HTTP cache from server to browser is opt-in and disabled by default.
  See the [HTTP client](/docs/http-client-plugin) and
  [HTTP cache](/docs/http-cache-plugin) guides.

## Authoring a plugin

Widget plugins can implement `setup` and `create`. They run in that order while a widget is being created, receive the in-progress `widget`, and return it. Use `setup` to add widget methods or initialize private plugin state under `widget.$in`; use `create` to connect behavior to methods added by other plugins.

This small example adds a `debug` method:

```javascript
import { createMerkurWidget } from '@merkur/core';
import { componentPlugin } from '@merkur/plugin-component';
import { eventEmitterPlugin } from '@merkur/plugin-event-emitter';
import { errorPlugin } from '@merkur/plugin-error';

export function debugPlugin() {
  return {
    async setup(widget) {
      widget.debug = (widget) => {
        console.info('State', widget.state);
        console.info('Props', widget.props);
      };
      return widget;
    },
    async create(widget) {
      return widget;
    },
  };
}

export const widgetDefinition = {
  name: 'debug-widget',
  version: '1.0.0',
  $plugins: [componentPlugin, eventEmitterPlugin, debugPlugin, errorPlugin],
};

const widget = await createMerkurWidget(widgetDefinition);
widget.debug();
```

When adding a plugin method in TypeScript, extend the relevant widget interfaces so the method is typed both during initialization and on the final widget. See [Merkur and TypeScript](/docs/merkur-and-typescript) for the roles of `WidgetDefinition`, `WidgetPartial`, `Widget`, and `RequiredWidgetKeys`. Methods on the final widget are bound; account for the in-progress widget argument in the interface signatures as described there.

The catalogue links to each plugin's guide, including installation, dependencies, and environment-specific notes where documented.