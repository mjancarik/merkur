---
sidebar_position: 3
title: Widget API
description: Learn about the Merkur widget API and structure
---

# Merkur widget API

The widget definition provides the name, version, plugins, and application
logic. `await createMerkurWidget(definition)` creates a live instance. The
instance is not the JSON returned by the widget API: the scaffold's server
combines `widget.info()` with rendered `html` and `slot` data. It does not send
the instance's methods, dependencies, or plugin internals.

In the browser, use `containerSelector` to identify a view's root or pass a
`container` element when the renderer supports it. Use `$external` for
application values outside reactive state, and `$dependencies` for services or
environment-specific helpers. Leave `$in` to Merkur and its plugins. List
plugin factories in `$plugins` when defining the widget.

The widget also contains two methods for plugins; `setup` and `create`. For more details continue to the [plugins](/docs/plugins) section. You can use these methods also in `widgetProperties`.

The widget instance is sealed after creation so you cannot add properties or functions to the widget directly. But for rare use cases you can use the `$external` property. Merkur automatically binds widget functions to receive the widget as a first argument. You can see it in the example widget.

Sometimes you might not be sure whether to store data in widget state or the `$external` property. The best way to decide is to ask if you need to react to the change of the variable. If you do, store it in state; if you don't, or specifically want to avoid that, `$external` might be the right choice.

```javascript
import { defineWidget } from '@merkur/core';
import {
  componentPlugin,
  createViewFactory,
  createSlotFactory,
} from '@merkur/plugin-component';
import { errorPlugin } from '@merkur/plugin-error';
import { eventEmitterPlugin } from '@merkur/plugin-event-emitter';

import HeadlineSlot from './slots/HeadlineSlot';
import View from './views/View';

import pkg from '../package.json';

import './style.css';

export default defineWidget({
  // base merkur widget structure
  name: pkg.name,
  version: pkg.version,
  containerSelector: '.container', // Can be omitted, usually filled right after widget creation.
  $plugins: [componentPlugin, eventEmitterPlugin, errorPlugin],

  // properties and methods which are added by componentPlugin
  viewFactory: createViewFactory((widget) => ({
    View,
    slotFactories: [
      createSlotFactory((widget) => ({
        name: 'headline',
        containerSelector: '.container-headline',
        View: HeadlineSlot,
      })),
    ],
  })),
  assets: [
    {
      name: 'widget.js',
      type: 'script',
    },
    {
      name: 'widget.css',
      type: 'stylesheet',
    },
  ],
  load(widget) {
    // We don't want to set environment into app state
    // eslint-disable-next-line no-unused-vars
    const { environment, ...restProps } = widget.props;

    return {
      counter: 0,
      ...restProps,
    };
  },

  // your own defined properties and methods
  onClick(widget) {
    widget.setState({ counter: widget.state.counter + 1 });
  },
  onReset(widget) {
    widget.setState({ counter: 0 });
  },
});

```

## Slots

Slots allow you to define custom views, which are rendered into different DOM containers placed anywhere else in the DOM tree and share the same widget instance (e.g. state, props, ...) as the main widget.

This enables the ability to render the same data (state) in multiple views in different iterations, or simply manage multiple copies of the same widget (slots uses the same view) on multiple places on the page without much hassle.

![Merkur widget slots](/img/slots.png)

The usage of slots is completely optional and can be omitted from the main widget structure. They're also very much dependent on the actual framework used on the frontend and require slight customization. However they are automatically defined in all default templates, when using `@merkur/create-widget` utility, so feel free to take a look at the implementation and adapt it to your needs.

The main difference in using slots is the definition of `createSlotFactory` function:

```javascript
  viewFactory: createViewFactory((widget) => ({
    View,
    slotFactories: [
      createSlotFactory((widget) => ({
        name: 'headline',
        containerSelector: '.container-headline',
        View: HeadlineSlot,
      })),
    ],
  })),
```

On the server, the renderer produces the main `html` and a `slot` object
keyed by slot name. The scaffold's widget API returns both alongside the
metadata from `widget.info()`. For example:

```json
{
  "html": "<main>Counter</main>",
  "slot": {
    "headline": {
      "name": "headline",
      "html": "<h2>Counter headline</h2>",
      "containerSelector": ".container-headline"
    }
  }
}
```

Give each slot its own container in the host. For SSR, insert the slot's
`html` into that container and keep its metadata with the main widget
properties. The React integration provides
[`MerkurSlot`](/docs/integration-with-app#slots) for this purpose.

To override the renderer's default entries, provide `src/entries/client.js`
or `src/entries/server.js` in your project.
