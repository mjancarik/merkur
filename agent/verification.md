# Setup, verification and release rules

## Environment and commands

Use Node.js **24** as pinned in `.nvmrc`. If Node 24 is already active,
run npm directly. Otherwise, from the repository root, run `nvm use` or
`fnm use`, whichever manager is available. Assume the fixed toolchain;
do not add compatibility workarounds for other versions. The normal
root setup is `npm ci`; its `postinstall` builds the Nx packages. Do not install
dependencies unnecessarily or run `npm install` inside packages.

When npm reports a peer conflict for versions that satisfy the peer range,
check whether a configured minimum release age excludes the requested version.
Use an eligible release rather than bypassing age or peer checks.

Run project tasks from the repository root using **only `npm run agent:*`**
scripts from [package.json](../package.json). If a command is missing, propose
an `agent:*` wrapper rather than invoking Nx, a package script or another task
runner directly.

## Checks

- Start with the narrowest relevant command. Available targets: `agent:lint`,
  `agent:build`, `agent:test`, `agent:smoke` and `agent:es`. For example:
  `npm run agent:test -- --projects=@merkur/core`.
- `agent:lint` selects JavaScript, TypeScript (including JSX and TSX), and
  `.svelte` files with the safe walker. It skips sensitive paths and symlinks
  and runs Biome against a private copy of that selection. Svelte markup and
  embedded scripts use Biome's experimental full support. Biome does not
  replace TypeScript type-checking or Svelte compilation.
  `agent:lint:test` verifies the selection and isolation. `npm run lint:fix`
  only copies fixes back after a successful check and rejects concurrent edits.
- When changing the lint engine, verify its own file discovery separately from
  the walker's selection. Biome 2.6.11 can load nested configuration even with
  `--config-path` and explicit filenames; a clean diagnostic list does not
  establish that excluded paths were never accessed.
- To run a package's own build or tests, or lint its source files without Nx,
  forward the workspace selector to npm. Build dependencies first if needed:

  ```bash
  npm run agent:build:workspace -- --workspace=@merkur/plugin-http-client
  npm run agent:test:workspace -- --workspace=@merkur/plugin-http-client
  npm run agent:lint:workspace -- --workspace=@merkur/plugin-http-client
  ```

- To type-check the DOM adapter's consumer fixture, run
  `npm run agent:typecheck:workspace -- packages/esmj-dom/tsconfig.consumer.json`
  from the repository root after building the adapter.

- Follow the surrounding Jest conventions: `__tests__`, `*.spec.js` or
  `*.test.js`. Cover changed behavior and relevant failure cases. Follow the
  [test-first workflow](workflow.md#bug-fixes-test-first) for bugs.
- The monorepo and `@merkur/tools` use Jest 30. Use the `node` environment
  for server-only tests and jsdom for browser tests instead of replacing its
  `window` or `document` globals.
- Run `npm run agent:verify` for the final local gate. It runs lint, builds,
  published-output smoke tests, package tests and ES version checks without
  the Nx cache. **It does not verify the website or release workflows.**
- For website changes, including MDX, run `npm run agent:website:typecheck`
  and `npm run agent:website:build`. Check changed links and anchors. For
  visual or interactive work, preview the production build with
  `npm run agent:website:preview -- --host 127.0.0.1 --port 4178 --no-open`
  on an available port. Apply the [website checklist](documentation.md),
  then stop any temporary preview you started.
- Distinguish passes, failures and unrun checks. Do not report an empty test
  selection, placeholder script or successful build as proof of runtime behavior.

## Changesets and releases

Every MR requires a changeset. Follow the [root README](../README.md), the
only authority for releases and changeset format. Ignore obsolete package
README instructions about Lerna or Conventional Commits. Never bump versions
or edit `CHANGELOG.md` manually. Use an empty changeset for non-release work
when appropriate; do not invent a package bump for a website-only change.
