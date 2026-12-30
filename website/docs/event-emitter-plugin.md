---
sidebar_position: 11
title: Event Emitter Plugin
description: Learn about the Event Emitter plugin for managing events in Merkur
---

# Event emitter plugin

The event emitter plugin is one of the base [Merkur](/) plugins which adds event methods to your widget. Other [Merkur plugins](/docs/plugins) can depend on it.

## Installation

Install `@merkur/plugin-event-emitter` if your widget does not already have
it, then add `eventEmitterPlugin` to `$plugins`. Events belong to one widget
instance; use DOM events or a shared host service if unrelated instances
need to communicate.

```javascript
// ./src/widget.js
import { eventEmitterPlugin } from '@merkur/plugin-event-emitter';

export const widgetProperties = {
  name,
  version,
  $plugins: [eventEmitterPlugin],
  // ... other properties
};

```

After that we have `on`, `off` and `emit` methods available on the widget.

## Methods

### on

- `eventName` - string
- `listener` - function

The `on` method adds a listener function to the end of the listeners array for the event named *eventName*.

```javascript
widget.on('save', (widget, ...rest) => {
  console.log(...rest);
});
```

### off

- `eventName` - string
- `listener` - function

Pass `off` the same function reference you passed to `on`. A new arrow
function with the same body does not remove the listener.

```javascript
const onSave = (_widget, data) => console.log(data);
widget.on('save', onSave);

// When the listener is no longer needed:
widget.off('save', onSave);
```

### emit

- `eventName` - string
- `...args` - any

`emit` calls listeners synchronously in registration order. Each listener
receives the widget first, followed by the emitted arguments. `emit` does not
await async listeners.

```javascript
widget.on('save', (widget, data) => {
  console.log(data);
});

widget.emit('save', { key: 1 }); // Logs { key: 1 }.
```
