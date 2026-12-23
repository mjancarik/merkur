---
sidebar_position: 2
title: Getting Started
description: Get started with Merkur - creating and setting up your first widget
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Getting started

## Installation

Create a starter widget with `@merkur/create-widget`. The generator offers
Preact, µhtml, Svelte, and vanilla JavaScript templates, and installs the
generated project's dependencies:

```shell
npx @merkur/create-widget my-widget
# Choose a view when prompted.
cd my-widget
npm run dev
```

You can select a view without the prompt by passing `--view preact`,
`--view uhtml`, `--view svelte`, or `--view vanilla`. For example:

```shell
npx @merkur/create-widget my-widget --view preact
```

By default, the CLI serves the development playground at
[http://localhost:4445](http://localhost:4445). Its widget API server uses
port `4444`; these are separate servers. If you change ports, follow the
addresses printed by the CLI. Open the playground, try the counter, then edit a
view or component and watch the change. The [live demo](/demo) is another
example of a widget running in the browser.

## Pick a view

The generator copies the selected view into `src/`. These short examples show
the different rendering styles; each starter also includes the counter
handlers, an error view, and a slot example.

<Tabs groupId="starter-view" defaultValue="preact">
  <TabItem value="preact" label="Preact">

`--view preact` uses Preact 11 and JSX. The starter passes widget state as props
and exposes widget methods to child components through Preact context. When
upgrading an existing widget, update `preact` and `@merkur/preact` together
and rebuild both the server and client bundles.

If your widget's Jest tests load modules as CommonJS, configure its
transformer to process Preact's `.mjs` files. New starters do this for you.

```jsx
function View(widget) {
  return (
    <WidgetContext.Provider value={widget}>
      <Counter counter={widget.state.counter} />
    </WidgetContext.Provider>
  );
}
```

  </TabItem>
  <TabItem value="uhtml" label="µhtml">

`--view uhtml` uses tagged template literals from µhtml:

```js
function Counter(widget) {
  return widget.$dependencies.html`
    <p>Count: ${widget.state.counter}</p>
    <button onclick=${widget.onClick}>Increase</button>
  `;
}
```

  </TabItem>
  <TabItem value="svelte" label="Svelte">

`--view svelte` uses Svelte components and stores provided through Svelte
context. `@merkur/svelte` 2 uses Svelte 5, and legacy component syntax
(`export let`, `$:`, and `on:click`) still works:

```svelte
<script>
  import { getContext } from 'svelte';

  const widget = getContext('widget');
  const state = getContext('state');
</script>

<p>Count: {$state.counter}</p>
<button on:click={widget.onClick}>Increase</button>
```

When upgrading an existing Svelte widget to `@merkur/svelte` 2, rebuild the
server and client bundles together. Keep Svelte's hydration comments in the HTML
your host inserts.

Keep your `@merkur/svelte/cli` configuration. If you set compiler options
yourself, use `generate: 'client'` or `'server'` and remove `hydratable`.
If you still build an ES9 bundle with Webpack, upgrade `@merkur/tool-webpack`
alongside the adapter so the build transpiles the Svelte 5 runtime.

Use Node.js 24. If you use the CommonJS adapter entries on Node.js 20 or 22,
use at least 20.19 or 22.12, respectively, to load Svelte's ES modules.

  </TabItem>
  <TabItem value="vanilla" label="Vanilla">

`--view vanilla` returns an HTML string. Its client entry wires the marked
elements to widget methods and updates the rendered state:

```js
function Counter(widget) {
  return `
    <p>Count: <span data-merkur="counter">${widget.state.counter}</span></p>
    <button data-merkur="on-increase">Increase</button>
  `;
}
```

  </TabItem>
</Tabs>

## Widget structure

The generated project combines shared server and widget files with the
renderer-specific view files:

```text
my-widget/
├── package.json
├── merkur.config.mjs
├── server/
│   ├── app.js
│   ├── config/
│   └── routes/
└── src/
    ├── widget.js
    ├── views/
    ├── components/
    └── slots/
```

The files under `views/`, `components/`, and `slots/` depend on the selected
template: for example, Preact uses JSX and Svelte uses `.svelte` components.
Some view templates also include renderer-specific client and server entries.

### package.json

The manifest contains the selected renderer's dependencies and scripts:

- `npm run dev` starts the development playground and widget server.
- `npm run build` creates the production build.
- `npm run lint` checks JavaScript, TypeScript (including JSX and TSX), and
  `.svelte` files with Biome. Svelte markup and embedded scripts use Biome's
  experimental full support. `npm run lint:fix` applies formatting and safe
  fixes. These commands do not replace TypeScript type-checking or a Svelte build.
- `npm start` starts the app's Express server after building.
- `npm test` runs the generated project's tests.

### merkur.config.mjs

This is the configuration file for the [Merkur CLI](/docs/merkur-cli). Use it
to extend or customize the default build and server configuration.

### src

`src/widget.js` defines the widget, its assets, handlers, and plugins.
The CLI and selected renderer provide the client and server entry points. The
chosen renderer's views and components live alongside `widget.js`; edit those
files to change what the widget displays.

### server

The generated Express app serves the development playground, static assets,
and widget API. Its configuration and routes live in this directory.

### server/config

The starter uses the `config` package to resolve server-side configuration by
environment. The widget API passes the configured widget values to the
server-rendered widget.

### server/routes

Widget API and error handlers are implemented under `server/routes/` in the
generated project. The widget API creates and server-renders the widget, then
returns its HTML, state, and asset metadata.

### app.js

`server/app.js` creates the Express application and configures its middleware
and routes.

## Add a plugin

The starter already includes component, event-emitter, and error plugins. To
add another capability, choose a plugin from the [plugin catalogue](/docs/plugins),
install its package in the generated project, import it in `src/widget.js`,
and add it to `$plugins`. Keep the starter's error plugin after the component
and event-emitter plugins.

## Verify server-side rendering

Run `npm run dev`, open the playground address printed by the CLI, and inspect
the page source (not just the live DOM in the Elements panel). The initial
widget markup should already be present in the HTML response before the
browser's client entry hydrates it. The counter should then respond to clicks.
The [integration guide](/docs/integration-with-app#hydrate-server-side-rendering-widget-mpa)
explains how a host application can render and hydrate the same HTML.
