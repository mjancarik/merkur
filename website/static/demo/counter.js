export function counterDefinition({ render, remove }) {
  const { componentPlugin } = window.Merkur.Plugin.Component;

  return {
    name: 'demo',
    version: '0.0.1',
    $plugins: [componentPlugin],

    load() {
      return { counter: 0 };
    },

    increase(widget) {
      return widget.setState({ counter: widget.state.counter + 1 });
    },

    reset(widget) {
      return widget.setState({ counter: 0 });
    },

    mount: render,
    update: render,
    unmount: remove,
  };
}
