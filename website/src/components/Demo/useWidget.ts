import { useEffect, useState } from 'react';

type Widget<S, A> = A & {
  state: S;
  mount: () => Promise<void>;
  unmount: () => Promise<void>;
};

type Definition<S, A> = (view: {
  render: (widget: Widget<S, A>) => void;
  remove: () => void;
}) => {
  name: string;
  version: string;
  $plugins: unknown[];
  load: () => S;
  mount: (widget: Widget<S, A>) => void;
  update: (widget: Widget<S, A>) => void;
  unmount: () => void;
};

type Runtime = {
  Core: {
    createMerkurWidget: (definition: object) => Promise<unknown>;
    getMerkur: () => {
      register: (factory: {
        name: string;
        version: string;
        createWidget: Runtime['Core']['createMerkurWidget'];
      }) => void;
      create: <S, A>(
        definition: ReturnType<Definition<S, A>>,
      ) => Promise<Widget<S, A>>;
    };
  };
  Plugin: { Component: { componentPlugin: unknown } };
};

declare global {
  interface Window {
    Merkur?: Runtime;
  }
}

export const runtimeScripts = {
  core: 'https://unpkg.com/@merkur/core@1.0.3/lib/index.umd.js',
  'plugin-component':
    'https://unpkg.com/@merkur/plugin-component@2.0.3/lib/index.umd.js',
} as const;

function loadScript(name: keyof typeof runtimeScripts) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtimeScripts[name];
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load @merkur/${name}`));
    document.head.appendChild(script);
  });
}

let runtime: Promise<Runtime> | undefined;

async function initialize() {
  await loadScript('core');
  await loadScript('plugin-component');
  const merkur = window.Merkur;
  if (!merkur) throw new Error('Merkur did not initialize');
  return merkur;
}

// React renders snapshots; the component plugin owns the state of each instance.
export function useWidget<S, A>(define: Definition<S, A>) {
  const [view, setView] = useState<{
    state: S;
    actions: A;
  }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let mounted: Widget<S, A> | undefined;
    function render(widget: Widget<S, A>) {
      if (!disposed) {
        setView({ state: widget.state, actions: widget });
      }
    }

    async function start() {
      runtime ??= initialize();
      const { Core } = await runtime;
      if (disposed) return;
      const registry = Core.getMerkur();
      const definition = define({
        render,
        remove() {
          if (!disposed) setView(undefined);
        },
      });
      registry.register({
        name: definition.name,
        version: definition.version,
        createWidget: Core.createMerkurWidget,
      });
      const widget = await registry.create<S, A>(definition);
      if (disposed) return;
      await widget.mount();
      if (disposed) await widget.unmount();
      else mounted = widget;
    }

    start().catch((error) => {
      console.error(`Cannot start ${define.name}`, error);
      if (!disposed) setFailed(true);
    });
    return () => {
      disposed = true;
      if (mounted) void mounted.unmount();
    };
  }, [define]);

  return { view, failed };
}
