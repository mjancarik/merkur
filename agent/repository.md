# Merkur repository and ownership

## Project overview

Merkur is a tiny, extensible JavaScript library for building **micro frontends**
(front-end microservices) with **server-side rendering enabled by default**. It
supports multiple templating libraries (Preact, µhtml, Svelte, and vanilla
template literals) and is extended through plugins.

Packages are published to the public npm registry under the `@merkur/*` scope.

## Repository layout

This is an **Nx-managed npm workspaces monorepo**. All publishable packages live
under `packages/*` and are published under the `@merkur/*` scope.

```
packages/
├── core/                        # @merkur/core — core library
├── cli/                         # @merkur/cli — command-line tooling
├── create-widget/               # @merkur/create-widget — project scaffolding (npx @merkur/create-widget)
├── integration/                 # framework integration base
├── integration-react/           # React integration
├── integration-custom-element/  # custom element integration
├── preact/                      # Preact templating adapter
├── svelte/                      # Svelte templating adapter
├── uhtml/                       # µhtml templating adapter
├── plugin-component/            # reusable component loading and rendering
├── plugin-css-scrambler/        # scopes/scrambles CSS class names
├── plugin-error/                # error handling and reporting
├── plugin-event-emitter/        # event emitter for widget communication
├── plugin-graphql-client/       # GraphQL client integration
├── plugin-http-cache/           # caches HTTP responses (SSR hydration)
├── plugin-http-client/          # HTTP client for API requests
├── plugin-router/               # client/server routing
├── plugin-select-preact/        # Preact state selector/binding
├── plugin-session-storage/      # session storage access
├── plugin-validation/           # data validation
├── tool-webpack/                # build/dev tooling
├── tool-storybook/              # Storybook integration
└── tools/                       # shared Merkur CLI tools (merkur-tools)
website/                         # Docusaurus documentation site (merkur.js.org)
utils/                           # Release and maintenance scripts
package.json                     # workspaces list + all top-level scripts
nx.json                          # Nx task pipeline
jest.config.js                   # Jest config
biome.json                       # Biome configuration
tsconfig.json                    # shared TypeScript config
createRollupConfig.mjs           # shared Rollup config
.changeset/                      # Changesets release management
```

Each package under `packages/*` follows the same layout:

```
src/                # source code
lib/                # build output (Rollup) — generated, do not edit
package.json        # per-package manifest + build/test scripts
```

## Where to make a change

- **Widget creation:** core registers factories by name and version, creates
  instances and binds widget methods. The component plugin supplies lifecycle
  and state behavior. Check both before changing when an action triggers a view
  update. Keep optional capabilities in plugins, not in core.
- **Views and hosts:** adapters render widgets; integrations embed them in a
  host. A server-rendered widget needs hydration, not a second client render.
  Keep browser-only access out of server execution paths.
- **New projects:** check the scaffold, selected renderer template and CLI
  defaults together. A template change affects future projects, not previously
  generated widgets.
- **Public contracts:** check the owning package's exports, types, tests and
  consumers together. Consult the package manifest rather than assuming a
  directory name is the import name.
- **Website:** [Docusaurus](../website/README.md) is separate from the root
  npm workspaces. Edit source under `website/docs`, `website/src` or
  `website/static`, not generated `website/build` or `website/.docusaurus`.
