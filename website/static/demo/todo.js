export function todoDefinition({ render, remove }) {
  const { componentPlugin } = window.Merkur.Plugin.Component;
  let nextId = 1;

  return {
    name: 'todo',
    version: '0.0.1',
    $plugins: [componentPlugin],

    /** @returns {{ todos: { id: number, text: string, completed: boolean }[], filter: 'All' | 'Active' | 'Completed' }} */
    load() {
      return { todos: [], filter: 'All' };
    },

    addTodo(widget, text) {
      const task = { id: nextId++, text: text.trim(), completed: false };
      return widget.setState({
        todos: [...widget.state.todos, task],
        filter: 'All',
      });
    },

    toggleTodo(widget, id) {
      const todos = widget.state.todos.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      );
      return widget.setState({ todos });
    },

    removeTodo(widget, id) {
      const todos = widget.state.todos.filter((task) => task.id !== id);
      return widget.setState({ todos });
    },

    setFilter(widget, filter) {
      return widget.setState({ filter });
    },

    clearCompleted(widget) {
      const todos = widget.state.todos.filter((task) => !task.completed);
      return widget.setState({ todos });
    },

    mount: render,
    update: render,
    unmount: remove,
  };
}
