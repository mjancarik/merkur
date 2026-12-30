# Merkur and TypeScript

Merkur's core and several plugins ship TypeScript declarations. The types
below distinguish the definition you write from the widget you receive at
runtime. Always `await createMerkurWidget(definition)` before calling
methods on the live widget.


## `WidgetDefinition`

The object passed to the `defineWidget()` function, which serves as the main config file of a Merkur widget instance. 

## `WidgetPartial`

The widget shape used for the first parameter of unbound methods. You'll
see it in plugin `setup` and `create` hooks and in component lifecycle
callbacks such as `load(widget)`. Component lifecycle callbacks can run
after creation, too.

`WidgetPartial` treats the properties listed in `RequiredWidgetKeys` as
required. If your plugin installs a method during setup, use module
augmentation to describe it. Add a key to `RequiredWidgetKeys` only when
you can guarantee it is present in the widgets covered by the augmentation;
the declaration does not install the plugin at runtime.

```ts
import type { WidgetPartial } from '@merkur/core';

declare module '@merkur/core' {
  interface WidgetDefinition {
    myMethod?: (widget: WidgetPartial, value: string) => void;
  }

  interface RequiredWidgetKeys {
    myMethod: unknown;
  }
}
```

## `Widget`

The live widget exposes bound methods. Define a method with the widget as
its first argument, such as `myMethod(widget, value)`, but call it as
`widget.myMethod(value)`. Merkur automatically supplies the first argument
to top-level functions on the widget when it finishes creating the instance.

