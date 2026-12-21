---
sidebar_position: 20
title: '@esmj/dom adapter'
description: Use @esmj/dom with Merkur as a client-only renderer
---

# @esmj/dom adapter

`@merkur/esmj-dom` adapts [@esmj/dom](https://www.npmjs.com/package/@esmj/dom)
to Merkur's widget lifecycle. It uses the same basic `createEsmjDomWidget`
factory shape as `@merkur/uhtml`, including `viewFactory`, main and slot views,
and optional `ErrorView`s.

## Setup

Install `@merkur/esmj-dom` in a Merkur widget project and use the client entry:

```js
import { createEsmjDomWidget } from '@merkur/esmj-dom/client';
import { componentPlugin } from '@merkur/plugin-component';

export const createWidget = createEsmjDomWidget({
  name: 'example',
  version: '1.0.0',
  containerSelector: '#app',
  $plugins: [componentPlugin],
  viewFactory: async () => ({
    View: () => <main>Hello from Merkur</main>,
  }),
});
```

Add `@merkur/esmj-dom/cli` to the Merkur CLI plugins in `merkur.config.mjs` to
select the adapter's client and server entries and configure JSX's automatic
runtime to import from `@esmj/dom`. The package does not integrate with the
project scaffolder.

## Client-only lifecycle

This adapter does not provide server rendering or hydration. Importing
`@merkur/esmj-dom/server` is safe in Node, but invoking its widget factory
rejects with an explicit unsupported-SSR error; it never returns empty
server-rendered HTML or pretends to hydrate.

On the initial mount, or when the selected view branch or target changes,
`@esmj/dom`'s `mount` replaces that container's content and disposes its prior
tree. Ordinary widget updates retain the existing DOM root so reactive
expressions can update it in place. On widget unmount, the adapter tears down
every container it owns. If a previously used selector resolves to a different
element on a later update, the former element is also unmounted.

## Reactive state and props

The client adapter exposes state and props as stable per-key signals. Read a
value with `.get()` and use a reactive child expression to update the DOM
without rebuilding its root:

```js
viewFactory: async (widget) => {
  const count = widget.state.count;

  return {
    View: () => createElement('p', {}, [() => count.get()]),
  };
};

widget.setState((previous) => ({ count: previous.count + 1 }));
widget.setProps({ title: 'Updated' });
```

Initialize keys before first use. Removing a key removes its handle from the
public record and makes that old handle read `undefined`; adding it later
reuses the same handle. Capture a handle before using it in a reactive
expression; looking the key up again after removal returns no handle. State and
props setter callbacks receive shallow plain snapshots; `load` returns a plain
full state replacement, and `info()` returns plain state and props snapshots.
Unmounting releases the DOM roots but leaves that widget's signals available
for a later remount.

This changes plain-value reads such as `widget.state.count` to
`widget.state.count.get()`. It is not compatible with SSR/hydration or custom
overrides of component `setState`, `setProps`, or `info()`.
