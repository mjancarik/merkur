---
"@merkur/svelte": major
"@merkur/create-widget": minor
"@merkur/tool-webpack": patch
---

Upgrade Merkur's Svelte adapter and Svelte widget scaffold to Svelte 5.

- **What** The adapter uses Svelte 5 server rendering and the client compatibility bridge. Both the CLI and Webpack integrations compile Svelte 5 components. The legacy Webpack ES9 build also transpiles the Svelte runtime to ES2018 syntax.
- **Why** Keep the renderer on a supported Svelte major while preserving Merkur's widget lifecycle and existing legacy component syntax.
- **How** Rebuild the widget's client and server bundles together and keep Svelte's hydration comments in the HTML. Remove `hydratable` from custom compiler settings and use `generate: 'client'` or `'server'`. If you use the legacy Webpack ES9 build, upgrade `@merkur/tool-webpack` alongside the adapter. Use Node.js 24, or Node.js 20.19+ or 22.12+ for the CommonJS adapter entries.
