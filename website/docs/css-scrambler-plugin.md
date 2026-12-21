---
sidebar_position: 19
title: CSS Scrambler Plugin
description: Scramble and look up CSS class names in Merkur widgets
---

# CSS scrambler plugin

`@merkur/plugin-css-scrambler` adds a `cn` helper to the widget. It uses the
`classnameHashtable` supplied with the widget definition to resolve class names.
The package also exports separate `postcss` and `server` entrypoints for use by
the relevant build or runtime code.

## Installation

Install `@merkur/plugin-css-scrambler`, then register `cssScramblePlugin` in the
widget's `$plugins` list:

```javascript
import { cssScramblePlugin } from '@merkur/plugin-css-scrambler';

const classnameHashtable = {};

export const widgetDefinition = {
  name: 'my-widget',
  version: '1.0.0',
  classnameHashtable,
  $plugins: [cssScramblePlugin],
};
```

Use the widget helper to resolve the class names you pass to it:

```javascript
const isActive = true;
const className = widget.cn('button', isActive && 'button-active');
```

The package exposes `@merkur/plugin-css-scrambler/postcss` and
`@merkur/plugin-css-scrambler/server` in addition to its main entrypoint. Choose
those entrypoints according to the CSS build and server integration used by
your project.
