# @merkur/esmj-dom

Client-side Merkur adapter for [@esmj/dom](https://www.npmjs.com/package/@esmj/dom).

```js
import { createEsmjDomWidget } from '@merkur/esmj-dom/client';

export const createWidget = createEsmjDomWidget({
  name: 'example',
  version: '1.0.0',
  containerSelector: '#app',
  viewFactory: async () => ({
    View: () => <main>Hello from Merkur</main>,
  }),
});
```

The adapter exposes the same basic widget factory API as `@merkur/uhtml`, including
main and slot views and optional `ErrorView`s. The CLI plugin (`@merkur/esmj-dom/cli`)
selects the package's client/server entries and configures the automatic JSX
runtime to use `@esmj/dom`.

## Reactive state and props

The client adapter exposes each state and props value as a stable signal:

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

Read values with `.get()` in setup, lifecycle methods, views, and callers.
`setState` and `setProps` updater callbacks receive shallow plain snapshots, and
the component `load` lifecycle returns a plain state replacement. `info()`
reports plain state and props snapshots. State and props keys must be present
before their first use; when a key is removed its old signal reads `undefined`,
and that same signal is reused if the key is later added again. Capture a
handle before using it in a reactive expression; looking up the key again after
removal returns no handle. Ordinary widget updates preserve the mounted DOM
tree; reactive child expressions update in place. Unmounting releases DOM roots
without discarding the widget's signals.

This adapter is client-only. Importing `@merkur/esmj-dom/server` is safe in Node,
but invoking its widget factory rejects with an explicit unsupported-SSR error.
It does not render server HTML or hydrate existing markup. On the client,
`@esmj/dom`'s `mount` replaces a container's previous tree and runs its teardown
hooks; the adapter also unmounts containers it previously owned if a selector
later resolves to a different element, and cleans owned containers on widget
unmount. This reactive state shape is specific to the client adapter and is not
compatible with code that reads `widget.state.key` or `widget.props.key` as
plain values, SSR/hydration, or custom overrides of the component setters or
`info()`.
