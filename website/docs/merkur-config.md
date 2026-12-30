---
sidebar_position: 8
title: Merkur Config
description: Learn about the Merkur configuration file and its options
---

# Merkur config

The `merkur.config.mjs` file is main configuration file for Merkur [CLI](/docs/merkur-cli) and your project.

The full merkur config can be look like:

```javascript
/**
 * @type import('@merkur/cli').defineConfig
 */
export default function ({ cliConfig, emitter,  }) {
  return {
    extends: [ '@merkur/preact/cli' ], // Merkur predefined extender
    task: { // available build tasks; production defaults are node, es15, and es11
      node: {
        name: 'node',
        build: ESBuildConfiguration, // https://esbuild.github.io/api/#build
      },
      es15: {
        name: 'es15',
        folder: 'es15',
        build: ESBuildConfiguration, // https://esbuild.github.io/api/#build
      },
      es13: {
        name: 'es13',
        folder: 'es13',
        build: ESBuildConfiguration, // https://esbuild.github.io/api/#build
      },
      es11: {
        name: 'es11',
        folder: 'es11',
        build: ESBuildConfiguration,
      },
      es9: {
        name: 'es9',
        folder: 'es9',
        build: ESBuildConfiguration, // https://esbuild.github.io/api/#build
      },
    },
    devServer: { // configuration for Merkur dev server
      protocol: 'http:',
      host: 'localhost:4445',
      port: 4445,
      staticPath: '/static',
      staticFolder: '{project_folder}/build/static',
      origin: 'http://localhost:4445'
    },
    defaultEntries: {
    // entries for your project, you can override it with creating /src/entries/{client|server.js} file
      client: [
        '{project_folder}/node_modules/@merkur/preact/entries/client.js'
      ],
      server: [
        '{project_folder}/node_modules/@merkur/preact/entries/server.js'
      ]
    },
    playground: {
      template: '{project_folder}/node_modules/@merkur/cli/src/templates/playground.ejs',
      templateFolders: [
        '{project_folder}/node_modules/@merkur/cli/src/templates',
        '{project_folder}/server/playground/templates',
      ],
      path: '/',
      widgetHandler: AsyncFunction,
      widgetParams: Function,
    },
    socketServer: {
      protocol: 'ws:',
      host: 'localhost:4321',
      port: 4321
    },
    widgetServer: {  // configuration for Merkur widget production server
      protocol: 'http:',
      host: 'localhost:4444',
      port: 4444,
      staticPath: '/static',
      staticFolder: '{project_folder}/build/static',
      buildFolder: '{project_folder}/build',
      clusters: 3,
      origin: 'http://localhost:4444'
      cors: {
        options: {
            origin: [
              new RegExp('^https?://localhost(:[0-9]+)?$'),
              new RegExp('^https?://127\\.0\\.0\\.1(:[0-9]+)?$'),
            ],
            methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
            optionsSuccessStatus: 200,
        }
      }
    },
    HMR: true,
    constant: {
      HOST: 'localhost',
    }
    onCliConfig, Function, //extending hook for cli config,
    onMerkurConfig: Function, // extending hook for merkur config,
    onTaskConfig: Function, // extending hook for task config,
    onTaskBuild, Function, // extending hook esbuild config
  };
}
```

## Production build targets

`npm run build` emits a Node 24 server bundle and two browser bundles: `es15`
(ES2024) and `es11` (ES2020). `es13` (ES2022) and `es9` (ES2018) remain
available. To build all four browser targets, pass the complete task list:

```bash
npm run build -- --runTasks node es15 es13 es11 es9
```

To make the selection persistent, set `cliConfig.runTasks` in
`merkur.config.mjs`. The list replaces the defaults, so include `node` for
server-rendered widgets. For a server deployment that runs only on Node 26,
optionally override the server target:

```js
export default function ({ cliConfig }) {
  return {
    ...(cliConfig.command === 'build' && {
      cliConfig: { runTasks: ['node', 'es15', 'es13', 'es11', 'es9'] },
    }),
    // Omit this override if your server also needs to run on Node 24.
    task: { node: { build: { target: 'node26' } } },
  };
}
```

## How to define custom task

To bundle a separate JavaScript asset with its own entry point, define a custom task:

```javascript
/**
 * @type import('@merkur/cli').defineConfig
 */
export default function () {
  return {
    onMerkurConfig({ cliConfig, merkurConfig }) {
      const { projectFolder, isProduction, staticFolder } = cliConfig;

      merkurConfig.task.es15Asset = {
        name: 'es15Asset',
        folder: 'es15',
        build: {
          entryPoints: [`${projectFolder}/src/customAsset.js`],
          entryNames: !isProduction ? 'customAsset' : 'customAsset.[hash]',
          platform: 'browser',
          target: 'es2024',
          outdir: `${staticFolder}/es15`,
          plugins: merkurConfig.task['es15'].build.plugins,
        },
      };

      merkurConfig.task.es9Asset = {
        name: 'es9Asset',
        folder: 'es9',
        build: {
          entryPoints: [`${projectFolder}/src/customAsset.js`],
          entryNames: !isProduction ? 'customAsset' : 'customAsset.[hash]',
          platform: 'browser',
          target: 'es2018',
          outdir: `${staticFolder}/es9`,
          plugins: merkurConfig.task['es9'].build.plugins,
        },
      };

      return merkurConfig;
    },
    onCliConfig({ cliConfig }) {
      // add es15Asset task to be run for `merkur dev`
      if (cliConfig.command === 'dev') {
        cliConfig.runTasks.push('es15Asset');
      }
    },
  };
}
```

## How to add esbuild plugin

By default Merkur [CLI](/docs/merkur-cli) as esbuild load only css files. If you want to use some css preprocessors like `less` or others. You must install esbuild plugin for that with `npm install esbuild-plugin-less --save dev` command. Then add new installed package in `merkur.config.js` to [esbuild](https://esbuild.github.io/) configuration.

```javascript
/**
 * @type import('@merkur/cli').defineConfig
 */
export default function ({ cliConfig, emitter,  }) {
  const loaders = [];

  try {
    const { lessLoader } = await import('esbuild-plugin-less');

    loaders.push(
      lessLoader({})
    );
  } catch {
    // Fail silently
  }

  return {
    onTaskBuild({ build }) {
      build.plugins.push(...loaders);

      return build;
    },
  };
}
```
The `esbuild-plugin-*` must be dynamic imported with `try/catch` block because `merkur.config.js` is used for all Merkur [CLI](/docs/merkur-cli) commands and of course for `merkur start` where dev dependencies can be missed. It depends on your CI/CD workflow. But we predict that you run `merkur start` command only with production dependencies where dev dependencies miss.

Or you want to use [Tailwind CSS](https://tailwindui.com/) framework. You must install esbuild plugin with `npm install esbuild-plugin-tailwindcss --save-dev` command. Then add new installed package in `merkur.config.js` to [esbuild](https://esbuild.github.io/) configuration.

```javascript
/**
 * @type import('@merkur/cli').defineConfig
 */
export default function ({ cliConfig, emitter,  }) {
  const loaders = [];

  try {
    const { tailwindPlugin } = await import('esbuild-plugin-tailwindcss');

    loaders.push(
      tailwindPlugin({})
    );
  } catch {
    // Fail silently
  }

  return {
    onTaskBuild({ build }) {
      build.plugins.push(...loaders);

      return build;
    },
  };
}
```

You must create file `tailwind.config.js` at the root of the project.

```javascript
// ./tailwind.config.js
export default {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  // For more, see: https://tailwindcss.com/docs/configuration
};
```

You must create file index.css and import index.css file to `./src/widget.js`.

```css
 /* ./src/style.css */
@import 'tailwindcss/base';
@import 'tailwindcss/components';
@import 'tailwindcss/utilities';
```

## How to override playground widgetParams to widget API

By default playground page pass all route query params to widgetParams. If you want to modify that logic which can be helpful for example with `@merkur/plugin-router` which route defined routes by `pathname` then is useful set widgetParams `pathname` to `req.path`. You can also reconfigure regular `path` for playground page for which playground page works.

```javascript
/**
 * @type import('@merkur/cli').defineConfig
 */
export default function ({ cliConfig, emitter, }) {
  return {
    playground: {
      widgetParams: req => {
        return new URLSearchParams({ pathname: req.path });
      },
      path: /(\/$|\/some-folder\/.*)/g
    }
  }
}
```

## Custom function in playground templates

In some use case you need use custom helper function in playground templates. For that use case you can use `playground` property in `merkur.config.mjs` file to define your custom function as show example below.

```javascript
function helperFunction() {
  return 'Hello world';
}

/**
 * @type import('@merkur/cli').defineConfig
 */
export default function ({ cliConfig, emitter, }) {
  return {
    playground: {
      utils: {
        helperFunction
      }
    }
  }
}
```

```ejs
<div><%- merkurConfig.playground.utils.helperFunction() %></div> // result <div>Hello world</div>
```
