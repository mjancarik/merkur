import { mount, unmount } from '@esmj/dom';
import {
  batch,
  createSignal,
  untrack,
  type Signal,
} from '@esmj/signals';
import {
  createMerkur,
  createMerkurWidget,
  type Widget,
  type WidgetPartial,
  type WidgetParams,
  type defineWidget,
} from '@merkur/core';
import {
  mapViews,
  type MapViewArgs,
} from '@merkur/plugin-component/helpers';
import type { ViewFactoryResult } from '@merkur/plugin-component';

type PlainSnapshot = Record<string, unknown>;
type InfoSnapshotResult = PlainSnapshot | null | undefined;
type ReadonlySignal<T> = Pick<Signal<T>, 'get'>;
type SignalRecord = Record<string, ReadonlySignal<unknown>>;
type PlainSetter =
  | PlainSnapshot
  | ((previous: PlainSnapshot) => PlainSnapshot);

type SignalizedRecord<T extends PlainSnapshot> = {
  readonly [K in keyof T]?: ReadonlySignal<T[K] | undefined>;
};

type SignalizedWidget<
  TState extends PlainSnapshot,
  TProps extends PlainSnapshot,
> = Omit<
  Widget,
  'info' | 'props' | 'setProps' | 'setState' | 'state'
> & {
  info: (...args: unknown[]) => Promise<
    PlainSnapshot & { props: Partial<TProps>; state: Partial<TState> }
  >;
  readonly props: SignalizedRecord<TProps>;
  setProps: (
    setter:
      | Partial<TProps>
      | ((previous: Partial<TProps>) => Partial<TProps>),
  ) => Promise<void>;
  setState: (
    setter:
      | Partial<TState>
      | ((previous: Partial<TState>) => Partial<TState>),
  ) => Promise<void>;
  readonly state: SignalizedRecord<TState>;
};

type SetupWidget<
  TState extends PlainSnapshot,
  TProps extends PlainSnapshot,
> = WidgetPartial & {
  readonly props: SignalizedRecord<TProps>;
  readonly state: SignalizedRecord<TState>;
};

type ReactiveView<TState extends PlainSnapshot, TProps extends PlainSnapshot> =
  (widget: SignalizedWidget<TState, TProps>) => unknown;

type ReactiveViewResult<
  TState extends PlainSnapshot,
  TProps extends PlainSnapshot,
> = {
  View: ReactiveView<TState, TProps>;
  ErrorView?: ReactiveView<TState, TProps>;
  slot?: Record<
    string,
    {
      name: string;
      containerSelector?: string;
      View: ReactiveView<TState, TProps>;
      ErrorView?: ReactiveView<TState, TProps>;
    }
  >;
};

type ReactiveViewFactory<
  TState extends PlainSnapshot,
  TProps extends PlainSnapshot,
> = (
  widget: SignalizedWidget<TState, TProps>,
) =>
  | ReactiveViewResult<TState, TProps>
  | Promise<ReactiveViewResult<TState, TProps>>;

type ClientWidgetDefinition<
  TState extends PlainSnapshot,
  TProps extends PlainSnapshot,
> = Omit<
  Parameters<typeof defineWidget>[0],
  | 'bootstrap'
  | 'create'
  | 'info'
  | 'load'
  | 'props'
  | 'setup'
  | 'state'
  | 'teardown'
  | 'viewFactory'
> & {
  bootstrap?: (
    widget: SignalizedWidget<TState, TProps>,
  ) => void | Promise<void>;
  create?: (
    widget: SetupWidget<TState, TProps>,
    ...args: unknown[]
  ) => WidgetPartial | Promise<WidgetPartial>;
  info?: (
    widget: SignalizedWidget<TState, TProps>,
    ...args: unknown[]
  ) => InfoSnapshotResult | Promise<InfoSnapshotResult>;
  load?: (
    widget: SignalizedWidget<TState, TProps>,
  ) => TState | undefined | Promise<TState | undefined>;
  props?: TProps;
  setup?: (
    widget: SetupWidget<TState, TProps>,
    ...args: unknown[]
  ) => WidgetPartial | Promise<WidgetPartial>;
  state?: TState;
  teardown?: (
    widget: SignalizedWidget<TState, TProps>,
  ) => void | Promise<void>;
  viewFactory: ReactiveViewFactory<TState, TProps>;
};

type RenderedView = {
  isError: boolean;
  View: MapViewArgs['View'];
};

function isPlainRecord(value: unknown): value is PlainSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function toPlainSnapshot(
  value: unknown,
  property: 'props' | 'state',
): PlainSnapshot {
  if (value === undefined || value === null) {
    return {};
  }

  if (!isPlainRecord(value)) {
    throw new TypeError(
      `${property} must be a plain object, null, or undefined`,
    );
  }

  return Object.fromEntries(Object.entries(value));
}

function toInfoSnapshot(value: unknown): PlainSnapshot {
  if (value === undefined || value === null) {
    return {};
  }

  if (!isPlainRecord(value)) {
    throw new TypeError('info must be a plain object');
  }

  return Object.fromEntries(Object.entries(value));
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    ((typeof value === 'object' && value !== null) ||
      typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  );
}

declare module '@merkur/core' {
  interface WidgetDependencies {
    mount: typeof mount;
    unmount: typeof unmount;
  }
}

/**
 * Client factory for creating Merkur widgets with @esmj/dom.
 */
export function createEsmjDomWidget<
  TState extends PlainSnapshot = PlainSnapshot,
  TProps extends PlainSnapshot = PlainSnapshot,
>(
  widgetDefinition: ClientWidgetDefinition<TState, TProps>,
) {
  const { name, version, $dependencies, viewFactory, ...restProps } =
    widgetDefinition;
  const mountedContainers = new WeakMap<
    WidgetPartial,
    Map<Element, RenderedView>
  >();
  const boundWidgets = new WeakMap<object, Widget>();
  const signalizedAccessors = new WeakMap<object, () => boolean>();

  const hasSignalizedAccessors = (widget: object) =>
    signalizedAccessors.get(widget)?.() === true;

  const isSignalizedSetupWidget = (
    value: unknown,
  ): value is SetupWidget<TState, TProps> =>
    isPlainRecord(value) &&
    hasSignalizedAccessors(value) &&
    isPlainRecord(value.state) &&
    isPlainRecord(value.props);

  const isSignalizedWidget = (
    value: unknown,
  ): value is SignalizedWidget<TState, TProps> =>
    isSignalizedSetupWidget(value) &&
    typeof value.setState === 'function' &&
    typeof value.setProps === 'function' &&
    typeof value.info === 'function';

  const getMountedContainers = (widget: WidgetPartial) => {
    let containers = mountedContainers.get(widget);

    if (!containers) {
      containers = new Map();
      mountedContainers.set(widget, containers);
    }

    return containers;
  };

  const installSignalRecord = (
    initialWidget: WidgetPartial,
    property: 'props' | 'state',
  ) => {
    const handles = new Map<string, Signal<unknown>>();
    const publicHandles = new Map<string, ReadonlySignal<unknown>>();
    const publicSignalValues = new WeakMap<object, Signal<unknown>>();
    const installedAccessors = new WeakMap<
      object,
      { get: () => SignalRecord; set: (value: unknown) => void }
    >();
    const record: SignalRecord = {};
    let activeKeys = new Set<string>();

    const snapshot = (): PlainSnapshot =>
      untrack(() =>
        Object.fromEntries(
          [...activeKeys].map((key) => [key, handles.get(key)?.get()]),
        ),
      );

    const reconcile = (next: PlainSnapshot) => {
      const nextKeys = Object.keys(next);
      const nextKeySet = new Set(nextKeys);

      for (const key of activeKeys) {
        if (!nextKeySet.has(key)) {
          delete record[key];
        }
      }

      for (const key of nextKeys) {
        let signal = handles.get(key);

        if (!signal) {
          signal = createSignal<unknown>(undefined);
          handles.set(key, signal);
          const createdSignal = signal;
          const publicHandle = { get: () => createdSignal.get() };
          publicHandles.set(key, publicHandle);
          publicSignalValues.set(publicHandle, createdSignal);
        }

        if (!activeKeys.has(key)) {
          Object.defineProperty(record, key, {
            configurable: true,
            enumerable: true,
            value: publicHandles.get(key),
          });
        }
      }

      activeKeys = nextKeySet;
      batch(() => {
        for (const key of nextKeys) {
          handles.get(key)?.set(next[key]);
        }

        for (const key of handles.keys()) {
          if (!nextKeySet.has(key)) {
            handles.get(key)?.set(undefined);
          }
        }
      });
    };

    const snapshotReplacement = (value: unknown) => {
      if (value === record) {
        return snapshot();
      }

      if (isPlainRecord(value)) {
        return untrack(() =>
          Object.fromEntries(
            Object.entries(value).map(([key, candidate]) => {
              const signal =
                typeof candidate === 'object' && candidate !== null
                  ? publicSignalValues.get(candidate)
                  : undefined;

              return [key, signal ? signal.get() : candidate];
            }),
          ),
        );
      }

      return toPlainSnapshot(value, property);
    };

    const adopt = (widget: WidgetPartial) => {
      const currentValue = widget[property];
      if (currentValue !== record) {
        reconcile(snapshotReplacement(currentValue));
      }

      const getter = () => record;
      const setter = (value: unknown) =>
        reconcile(snapshotReplacement(value));
      Object.defineProperty(widget, property, {
        configurable: true,
        enumerable: true,
        get: getter,
        set: setter,
      });
      installedAccessors.set(widget, { get: getter, set: setter });
    };

    reconcile(toPlainSnapshot(initialWidget[property], property));
    adopt(initialWidget);

    return {
      record,
      snapshot,
      adopt,
      isInstalled: (widget: object) => {
        const accessors = installedAccessors.get(widget);
        const descriptor = Object.getOwnPropertyDescriptor(widget, property);

        return (
          descriptor?.get === accessors?.get &&
          descriptor?.set === accessors?.set
        );
      },
    };
  };

  const installReactiveState = (
    widget: WidgetPartial,
    userInfo: ClientWidgetDefinition<TState, TProps>['info'],
  ) => {
    const state = installSignalRecord(widget, 'state');
    const props = installSignalRecord(widget, 'props');
    const originalSetState = widget.setState;
    const originalSetProps = widget.setProps;
    const originalInfo = widget.info;

    const wrappedSetState = (target: WidgetPartial, setter: PlainSetter) =>
      originalSetState(target, () => {
        const previous = state.snapshot();
        const patch =
          typeof setter === 'function' ? setter(previous) : setter;

        return { ...previous, ...patch };
      });

    const wrappedSetProps = (target: WidgetPartial, setter: PlainSetter) =>
      originalSetProps(target, () => {
        const previous = props.snapshot();
        const patch =
          typeof setter === 'function' ? setter(previous) : setter;

        return { ...previous, ...patch };
      });

    const wrappedInfo = async (
      target: WidgetPartial,
      ...args: unknown[]
    ) => {
      // The core declaration omits plugin-component's runtime info arguments.
      const info: unknown = await Reflect.apply(originalInfo, target, [
        target,
        ...args,
      ]);

      if (!isSignalizedWidget(target)) {
        throw new Error('Cannot read info from an uninitialized widget.');
      }

      const customInfo = userInfo ? await userInfo(target, ...args) : {};

      return {
        ...toInfoSnapshot(info),
        ...toInfoSnapshot(customInfo),
        props: props.snapshot(),
        state: state.snapshot(),
      };
    };

    const adopt = (target: WidgetPartial) => {
      state.adopt(target);
      props.adopt(target);
      Object.defineProperties(target, {
        setState: {
          configurable: true,
          enumerable: true,
          writable: true,
          value: wrappedSetState,
        },
        setProps: {
          configurable: true,
          enumerable: true,
          writable: true,
          value: wrappedSetProps,
        },
        info: {
          configurable: true,
          enumerable: true,
          writable: true,
          value: wrappedInfo,
        },
      });
      signalizedAccessors.set(
        target,
        () => state.isInstalled(target) && props.isInstalled(target),
      );

      return target;
    };

    adopt(widget);
    return { adopt };
  };

  const adaptView = (
    View: ReactiveView<TState, TProps>,
  ): MapViewArgs['View'] =>
    (widget) => {
      if (!isSignalizedWidget(widget)) {
        throw new Error('Cannot render a view with an uninitialized widget.');
      }

      const view = View(widget);
      if (isPromiseLike(view)) {
        throw new TypeError(
          'Views must return synchronously; asynchronous views are not supported.',
        );
      }

      return view;
    };

  const adaptViewFactory = async (
    widget: Widget,
  ): Promise<ViewFactoryResult> => {
    if (!isSignalizedWidget(widget)) {
      throw new Error('Cannot resolve views for an uninitialized widget.');
    }

    const views = await viewFactory(widget);
    const { View, ErrorView, slot: slotViews, ...viewProperties } = views;
    const slot = slotViews
      ? Object.fromEntries(
          Object.entries(slotViews).map(([name, slotView]) => {
            const { View: slotViewFn, ErrorView: slotErrorView, ...rest } =
              slotView;

            return [
              name,
              {
                ...rest,
                View: adaptView(slotViewFn),
                ...(slotErrorView
                  ? { ErrorView: adaptView(slotErrorView) }
                  : {}),
              },
            ];
          }),
        )
      : undefined;

    return {
      ...viewProperties,
      View: adaptView(View),
      ...(ErrorView ? { ErrorView: adaptView(ErrorView) } : {}),
      ...(slot ? { slot } : {}),
    };
  };

  const renderViews = async (widget: WidgetPartial) => {
    const containers = getMountedContainers(widget);
    const currentContainers = new Set<Element>();
    const boundWidget = boundWidgets.get(widget);

    if (!boundWidget) {
      throw new Error('Cannot render an uninitialized Merkur widget.');
    }

    await mapViews(
      boundWidget,
      adaptViewFactory,
      ({ View, ErrorView, container }) => {
        if (!container) {
          return;
        }

        currentContainers.add(container);
        // @ts-expect-error the @merkur/plugin-error is optional
        const isError = Boolean(widget?.error?.status);
        const selectedView = isError ? ErrorView : View;

        if (!selectedView) {
          if (containers.has(container)) {
            widget.$dependencies.unmount(container);
            containers.delete(container);
          }
          return;
        }

        const currentView = containers.get(container);

        if (
          !isError &&
          currentView?.View === selectedView &&
          currentView.isError === isError
        ) {
          return;
        }

        const renderedView = selectedView(widget);
        containers.delete(container);
        widget.$dependencies.mount(container, renderedView);
        containers.set(container, { isError, View: selectedView });
      },
    );

    for (const container of containers.keys()) {
      if (!currentContainers.has(container)) {
        widget.$dependencies.unmount(container);
        containers.delete(container);
      }
    }
  };

  const createWidgetInstance = async (
    widgetParams: WidgetParams,
  ): Promise<Widget> => {
    const effectiveDefinition = { ...restProps, ...widgetParams };
    const {
      bootstrap: userBootstrap,
      create: userCreate,
      info: userInfo,
      setup: userSetup,
      teardown: userTeardown,
      ...coreDefinition
    } = effectiveDefinition;
    let initializedWidget: WidgetPartial | undefined;
    let signalRuntime: ReturnType<typeof installReactiveState> | undefined;
    const widget = await createMerkurWidget({
      name,
      version,
      ...coreDefinition,
      viewFactory: adaptViewFactory,
      $dependencies: {
        ...$dependencies,
        mount,
        unmount,
      },
      async setup(widget, ...args) {
        signalRuntime = installReactiveState(widget, userInfo);

        if (!isSignalizedSetupWidget(widget)) {
          throw new Error('Cannot initialize widget state signals.');
        }

        let setupResult: WidgetPartial = widget;
        if (typeof userSetup === 'function') {
          setupResult = await userSetup(widget, ...args);
        }

        if (!isPlainRecord(setupResult)) {
          throw new TypeError('The @merkur/esmj-dom setup must return a widget.');
        }

        const adoptedWidget = signalRuntime.adopt(setupResult);
        initializedWidget = adoptedWidget;
        if (!isSignalizedSetupWidget(adoptedWidget)) {
          throw new Error('Cannot initialize widget state signals.');
        }

        return adoptedWidget;
      },
      async create(widget, ...args) {
        if (!signalRuntime || !isPlainRecord(widget)) {
          throw new TypeError('Cannot adopt the widget created by a plugin.');
        }
        const pluginWidget = signalRuntime.adopt(widget);
        initializedWidget = pluginWidget;

        let createResult: WidgetPartial = pluginWidget;
        if (typeof userCreate === 'function') {
          createResult = await userCreate(pluginWidget, ...args);
        }

        if (!isPlainRecord(createResult)) {
          throw new TypeError('The @merkur/esmj-dom create must return a widget.');
        }
        const adoptedWidget = signalRuntime.adopt(createResult);
        initializedWidget = adoptedWidget;
        if (!isSignalizedSetupWidget(adoptedWidget)) {
          throw new Error('Cannot initialize widget state signals.');
        }

        return adoptedWidget;
      },
      async bootstrap(widget) {
        if (!isSignalizedWidget(widget)) {
          throw new Error('Cannot bootstrap an uninitialized widget.');
        }

        await userBootstrap?.(widget);
      },
      async mount(widget) {
        await renderViews(widget);
      },
      async update(widget) {
        await renderViews(widget);
      },
      async unmount(widget) {
        const containers = getMountedContainers(widget);

        for (const container of containers.keys()) {
          widget.$dependencies.unmount(container);
          containers.delete(container);
        }
      },
      async teardown(widget) {
        if (!isSignalizedWidget(widget)) {
          throw new Error('Cannot tear down an uninitialized widget.');
        }

        await userTeardown?.(widget);
      },
    });

    const completedWidget: unknown = widget;
    if (
      !Object.is(completedWidget, initializedWidget) ||
      !isSignalizedWidget(completedWidget)
    ) {
      throw new Error('Widget setup did not preserve the reactive widget.');
    }

    boundWidgets.set(widget, widget);

    return widget;
  };

  const widgetFactory = async (
    widgetParams: WidgetParams,
  ): Promise<SignalizedWidget<TState, TProps>> => {
    const widget: unknown = await createWidgetInstance(widgetParams);

    if (!isSignalizedWidget(widget)) {
      throw new Error('Widget factory returned an invalid signalized widget.');
    }

    return widget;
  };

  createMerkur().register({
    name,
    version,
    createWidget: createWidgetInstance,
  });

  return widgetFactory;
}
