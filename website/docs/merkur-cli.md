---
sidebar_position: 7
title: Merkur CLI
description: Learn about the Merkur command-line interface and its capabilities
---

# Merkur CLI

The Merkur CLI builds widgets with [esbuild](https://esbuild.github.io/) and
reads [merkur.config.mjs](/docs/merkur-config) from your project. Run the
commands from the widget's root. Generated projects already map `npm run
dev`, `npm run build`, and `npm start` to the corresponding CLI commands.

## Commands

- `merkur dev` watches source files, builds in memory by default, and starts the widget server and playground with the [Merkur Dev Client](/docs/integration-with-app#merkur-dev-client).
- `merkur build` writes the [configured build targets](/docs/merkur-config#production-build-targets) to disk.
- `merkur build-playground` (WIP) builds a static version of the playground.
- `merkur test` runs Jest with `./jest.config.js` and forwards arguments such as `--watchAll`. In a generated widget, `npm test` builds before running all tests; `npm run test:unit` runs just unit tests without a build.
- `merkur start` starts the servers without rebuilding. Run `npm run build` first.
- `merkur custom <part>` copies a playground template into the project for customization.

The CLI defaults `NODE_ENV` to `development` for `dev` and `build-playground`,
`production` for `build` and `start`, and `test` for `test`. It does not
override an existing value.

## Adding a custom command into @merkur/cli

When the current directory contains `merkur.config.mjs`, the CLI looks for
commands in `cli/commands` and in `commands` inside installed `@merkur`
packages. If you publish commands in a package, include that directory in
the published files.

Create `cli/commands/showProject.mjs` in your project. Export a function
that receives the [Commander](https://www.npmjs.com/package/commander)
instance and returns the command it registers:

```javascript
export default ({ program, createCommandConfig }) =>
  program
    .command('show-project')
    .description('Print the widget project directory')
    .action(async () => {
      const { cliConfig } = await createCommandConfig({
        args: {},
        command: 'show-project',
      });
      console.log(cliConfig.projectFolder);
    });
```

Run `npx merkur show-project` from the widget's root to print its path.

## Custom playground template

Run `npx merkur custom playground:body` to copy `body.ejs`, or
`npx merkur custom playground:footer` to copy `footer.ejs`. Edit the copy
under `server/playground/templates` by default. Each command overwrites
the corresponding file if it already exists.
