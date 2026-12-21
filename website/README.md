# Website

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

Use Node.js 24 for local development. The website has a separate lockfile;
install its dependencies with `npm ci --prefix website`. Its Docusaurus 3.10
build deliberately keeps Webpack rather than opting into Rspack.

## Homepage

The homepage uses the **Bright by Composition** design and the Precision Fold
logo. The hero and static composition diagram live in
[`src/pages/index.tsx`](src/pages/index.tsx); the six linked capability cards live
in [`src/components/HomepageFeatures`](src/components/HomepageFeatures).
CSS Modules keep the light and dark homepage palettes separate from documentation
content. The renderer and plugin labels in the diagram are examples, not controls.

From the repository root, validate with `npm run agent:website:typecheck` and
`npm run agent:website:build`. Preview the production build with
`npm run agent:website:preview -- --host 127.0.0.1 --port 4178 --no-open`.
Check the homepage at desktop and mobile widths in both themes; custom-element
integration must remain described as client-side only.

## Shared navigation and footer

Keep header alignment and footer colors in [global styles](src/css/custom.css),
not in page modules. With the production preview open on the homepage, run
[the layout regression test](tests/site-layout.js) in the browser console.
It compares menu positions and header, footer and copyright colors across
the homepage, introduction, plugin catalogue and demo at three widths in
both themes. Use an isolated browser profile because the test switches themes.

## Demo and artwork

The [demo](src/pages/demo.tsx) shares the homepage palette. Its counter and
task list use the [same browser runtime](src/components/Demo/useWidget.ts)
but have independent Merkur state. Add a task, filter and reopen it, and check
that the counter hasn't changed. Tasks are in memory only: reloading or leaving
the page starts a fresh list. Check both widgets again on return.

The demo imports its [widget definitions](static/demo) directly. The
[code panel](src/components/Demo/WidgetCode.tsx) fetches those same files for
display. The live demo and browser examples share the pinned CDN URLs in
[`useWidget.ts`](src/components/Demo/useWidget.ts).
Check both integrations, switching tabs and closing the panel without losing
widget state. The plain DOM view and task summary are teaching examples;
the live page uses React.

The [plugin catalogue](src/components/PluginCatalogue) is rendered on the
[plugins page](docs/plugins.md). When adding a plugin, check that its detail link
resolves and its category and search filters work together. Documentation theme
styles in [custom.css](src/css/custom.css) are scoped to `.docs-wrapper`.

Keep the public filenames in [static/img](static/img) stable. Mirror changes to
`hello-widget.png`, `merkur-illustration.png` and `merkur-integration-lifecycle.png`
in [the shared images directory](../images). Keep the actual starter UI visible
inside the screenshot frames; the slot annotations point to the same counter
state in two views.

## Installation

```bash
yarn
```

## Local Development

```bash
yarn start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
yarn build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Deployment

Using SSH:

```bash
USE_SSH=true yarn deploy
```

Not using SSH:

```bash
GIT_USER=<Your GitHub username> yarn deploy
```

If you are using GitHub pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.
