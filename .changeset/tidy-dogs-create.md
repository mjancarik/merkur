---
"@merkur/esmj-dom": minor
---

Add a client-only Merkur adapter for @esmj/dom with reactive state and props.

- **What** Add the `@merkur/esmj-dom` client widget factory, CLI JSX/runtime entries, reactive per-key state and props signals, an explicit unsupported server factory, and lifecycle and usage documentation.
- **Why** Merkur projects can use `@esmj/dom` through the same basic widget and view lifecycle API as the existing renderer adapters while retaining stable reactive widget state.
- **How** Install `@merkur/esmj-dom`, use its `/client` factory and CLI plugin, read state and props through `.get()`, and do not use its `/server` entry to render or hydrate.
