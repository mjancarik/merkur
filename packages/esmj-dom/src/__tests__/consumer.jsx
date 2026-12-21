import { createEsmjDomWidget } from '@merkur/esmj-dom/client';
import { componentPlugin } from '@merkur/plugin-component';

const widgetFactory = createEsmjDomWidget({
  name: 'esmj-dom-jsx-consumer',
  version: '1',
  containerSelector: '#app',
  state: { label: 'mounted' },
  $plugins: [componentPlugin],
  viewFactory: async (widget) => {
    const label = widget.state.label;

    return {
      View: () => (
        <main>
          <p>{() => label.get()}</p>
        </main>
      ),
    };
  },
});

globalThis.createMountedWidget = async () => {
  const widget = await widgetFactory({});
  await widget.mount();
  return widget;
};
