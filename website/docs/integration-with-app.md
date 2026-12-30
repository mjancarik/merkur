---
sidebar_position: 5
title: Integration With Your App
description: Learn how to integrate Merkur widgets into your existing application
---

# Integration with your app

Merkur widgets can be added to an existing application without replacing its
framework or language. A host written in React, PHP, Python, Java, or another
stack can request a widget's REST API response, render its HTML, and load its
assets in the browser.

## Choose an integration

- **React:** use [`MerkurWidget`](#integration-with-react). It renders the
  widget's server HTML when available and handles browser asset loading,
  mounting, and unmounting.
- **Another SPA:** use [`@merkur/integration`](#revive-merkur-widget-in-browser-spa)
  to load the returned assets and create the widget. The host owns the
  container and cleanup.
- **A server-rendered page or a host in another language:** fetch widget
  properties on the server, include the HTML and styles in the response, and
  hydrate in the browser using the
  [SSR flow](#hydrate-server-side-rendering-widget-mpa).
- **A CMS or static page with no server-side widget render:** use a
  [custom element](/docs/register-custom-element) only when client-side
  rendering is acceptable. Custom-element integration does not provide SSR.

![Merkur Integration Info](/img/merkur-integration-info.jpg)

The server-rendered integration flow is:

1. The host requests the widget API and provides any props needed for the
   initial render.
2. The widget renders HTML on its server.
3. The API returns widget metadata, state, rendered HTML, and asset
   descriptions.
4. The host includes the HTML and styles in its response.
5. In the browser, the host loads the widget assets and creates and mounts the
   widget. A host integration component can manage these steps for you.
6. The widget runs alongside the host application. The host can pass props to
   the widget; the widget can communicate back through native DOM events or
   Merkur events.

## API call for widget properties

Request the widget API from the host server when rendering a page on the
server, or from the browser in an SPA. The scaffolded local widget API uses
port `4444` by default; the development playground uses a separate port,
`4445`. Follow the CLI's output if you configure different ports.

```js
const response = await fetch('http://localhost:4444/widget');
if (!response.ok) {
  throw new Error(`Widget request failed: ${response.status}`);
}

const widgetProperties = await response.json();
widgetProperties.containerSelector = '.widget__container';
```

The response contains the HTML and asset metadata needed by the host. A
shortened example:

```json
{
  "name": "my-widget",
  "version": "0.0.1",
  "containerSelector": ".widget__container",
  "state": { "counter": 0 },
  "assets": [
    {
      "name": "widget.js",
      "type": "script",
      "source": {
        "es15": "http://localhost:4444/static/es15/widget.js",
        "es11": "http://localhost:4444/static/es11/widget.js"
      }
    },
    {
      "name": "widget.css",
      "type": "stylesheet",
      "source": "http://localhost:4444/static/es15/widget.css"
    }
  ],
  "html": "<div>Server-rendered widget HTML</div>"
}
```

Asset URLs and available script variants depend on the widget build. The asset
helper selects the newest available supported variant in this order: `es15`,
`es13`, `es11`, `es9`. ES15 detection checks for `Promise.withResolvers` and
`Object.groupBy`. The host's own browser bundle must run on its supported
browsers before the helper can select a widget bundle.

## Revive merkur widget in browser (SPA)

For a browser-rendered SPA, create a matching container, put the server HTML
inside it, load the API's assets, then create and mount the widget. Install
`@merkur/integration` and `@merkur/core` in the host's browser bundle if they
are not already dependencies:

```shell
npm install @merkur/integration @merkur/core
```

```js
import { getMerkur } from '@merkur/core';
import { loadAssets } from '@merkur/integration';

const widgetProperties = await fetch('/widget').then((response) => {
  if (!response.ok) {
    throw new Error(`Widget request failed: ${response.status}`);
  }
  return response.json();
});

widgetProperties.containerSelector = '.widget__container';

const container = document.createElement('div');
container.className = 'widget__container';
container.innerHTML = widgetProperties.html;
document.body.appendChild(container);

await loadAssets(widgetProperties.assets);
const widget = await getMerkur().create(widgetProperties);
await widget.mount();

// When the host removes this widget:
await widget.unmount();
container.remove();
```

`loadAssets()` handles the widget's script and stylesheet assets, including
the source variants returned by the API. It also supports JSON and inline
assets. If an asset is marked optional and fails to load, its result has a
`null` element; a required asset failure is reported as an error. When the
host removes or replaces the container, unmount the widget as part of the
host's cleanup.

## Hydrate server side rendering widget (MPA)

For a multi-page app or a host written in another language, fetch the widget
properties during the host's server render. Put `properties.html` inside the
container selected by `properties.containerSelector`, include stylesheet
assets in the page, and safely serialize the properties for the browser.
Use your host framework's safe JSON-serialization mechanism; do not interpolate
untrusted JSON directly into a script.

The rendered page should place the widget HTML before the browser entry that
hydrates it:

```html
<head>
  <!-- Render a stylesheet link for each stylesheet asset here. -->
</head>
<body>
<div class="widget__container">
  <!-- Insert the trusted, server-rendered properties.html here. -->
</div>
<script>
  // Use the host framework's safe serializer when rendering this value.
  window.widgetProperties = /* serialized properties */;
</script>
<script type="module" src="/assets/widget-hydrate.js"></script>
</body>
```

The browser entry can then load the returned assets and mount the widget:

```js
// widget-hydrate.js
import { getMerkur } from '@merkur/core';
import { loadAssets } from '@merkur/integration';

const widgetProperties = window.widgetProperties;
await loadAssets(widgetProperties.assets);

const widget = await getMerkur().create(widgetProperties);
await widget.mount();
```

This keeps the initial HTML available to the browser before JavaScript runs;
the browser entry revives that markup instead of asking the host to render a
second copy. When a client-side navigation removes the widget, unmount its
instance. For hosts without a browser-side JavaScript entry, leave the
server-rendered HTML static and do not expect widget interactions to run.

## Integration with React

For a React host, install `@merkur/integration-react` and its peer
dependencies (`@merkur/core`, `react`, and `react-dom`) if they are not already
in the host:

```shell
npm install @merkur/integration-react @merkur/core react react-dom
```

Use `MerkurWidget` and pass it the widget properties from the API.
Fetch those properties during the host's server render if the initial React
response should include widget HTML. The component loads assets in the
browser, mounts the widget, and unmounts it when the React component is
removed. Its container selector must be an ID or class selector.

```jsx
import { MerkurWidget } from '@merkur/integration-react';

function WidgetRegion({ widgetProperties }) {
  return (
    <MerkurWidget
      widgetProperties={{
        ...widgetProperties,
        containerSelector: '.widget__container',
      }}
      onWidgetMounted={(widget) => {
        console.info('Widget mounted', widget.name);
      }}
      onWidgetUnmounting={(widget) => {
        console.info('Widget is unmounting', widget.name);
      }}
      onError={(error) => {
        console.error('Widget error:', error);
        return false;
      }}
    >
      <p>Loading widget…</p>
    </MerkurWidget>
  );
}
```

The children provide a fallback while the widget is not ready or has failed.
They can also be a function receiving `{ error }` to distinguish loading from
an error. Returning `true` from `onError` suppresses the component's default
error fallback; returning `false` or nothing leaves it in place.

### Slots

`MerkurSlot` renders a named slot from the same widget properties. It does not
manage the widget lifecycle on its own: keep it in a React tree that also
contains `MerkurWidget`.

```jsx
import { MerkurSlot, MerkurWidget } from '@merkur/integration-react';

function WidgetWithHeadline({ widgetProperties }) {
  return (
    <>
      <MerkurWidget widgetProperties={widgetProperties}>
        <p>Loading widget…</p>
      </MerkurWidget>
      <MerkurSlot slotName="headline" widgetProperties={widgetProperties} />
    </>
  );
}
```

## Merkur Dev Client

The Merkur Dev Client can update widget assets in an integrated application
while `merkur dev` is running. Include its script only in development:

```html
<script src="http://localhost:4445/__dev__/js/merkurDevClient.js"></script>
```

For example, an EJS host can conditionally include it:

```ejs
<% if (process.env.NODE_ENV === 'development') { %>
  <script src="http://localhost:4445/__dev__/js/merkurDevClient.js"></script>
<% } %>
```

The client connects to the development server, watches widget assets, and
updates them without reloading the host page. Do not include this development
script in production.
