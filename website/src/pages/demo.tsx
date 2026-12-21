import React, { useRef, useState } from 'react';
import Layout from '@theme/Layout';
import BrowserOnly from '@docusaurus/BrowserOnly';
import WidgetCode, { type Example } from '../components/Demo/WidgetCode';
import Link from '@docusaurus/Link';
import { useWidget } from '../components/Demo/useWidget';
import { counterDefinition } from '../../static/demo/counter.js';
import { todoDefinition } from '../../static/demo/todo.js';
import home from './index.module.css';
import styles from './demo.module.css';

function Status({ failed = false }: { failed?: boolean }) {
  return failed ? (
    <p role='alert'>Could not load this widget. Check your connection and reload.</p>
  ) : (
    <p role='status'>Loading widget...</p>
  );
}

type CounterActions = { increase(): void; reset(): void };

function Counter() {
  const { view, failed } = useWidget<{ counter: number }, CounterActions>(
    counterDefinition,
  );
  if (failed || !view) return <Status failed={failed} />;
  const { state, actions } = view;
  return (
    <>
      <output className={styles.count} id='counter' aria-label='Counter'>
        {state.counter}
      </output>
      <div className={styles.row}>
        <button id='increase' className={styles.primary}
          onClick={() => actions.increase()}>
          Increase
        </button>
        <button id='reset' onClick={() => actions.reset()}>Reset</button>
      </div>
    </>
  );
}

const filters = ['All', 'Active', 'Completed'] as const;
type Task = { id: number; text: string; completed: boolean };
type TaskState = { todos: Task[]; filter: (typeof filters)[number] };
type TaskActions = {
  addTodo(text: string): void;
  toggleTodo(id: number): void;
  removeTodo(id: number): void;
  setFilter(filter: TaskState['filter']): void;
  clearCompleted(): void;
};

function Tasks() {
  const { view, failed } = useWidget<TaskState, TaskActions>(todoDefinition);
  const input = useRef<HTMLInputElement>(null);
  if (failed || !view) return <Status failed={failed} />;
  const { state: { todos, filter }, actions } = view;
  const remaining = todos.filter((task) => !task.completed).length;
  const visible = todos.filter(
    (task) => filter === 'All' || task.completed === (filter === 'Completed'),
  );
  return (
    <>
      <form className={styles.row} onSubmit={(event) => {
        event.preventDefault();
        const field = input.current!;
        actions.addTodo(field.value);
        field.value = '';
        field.focus();
      }}>
        <input ref={input} aria-label='New task' placeholder='Add a task...'
          required pattern='.*\S.*' title='Enter a task, not just spaces.' autoComplete='off' />
        <button className={styles.primary} type='submit'>Add</button>
      </form>
      <div className={styles.filters} role='group' aria-label='Show tasks'>
        {filters.map((option) => (
          <button key={option} aria-pressed={filter === option}
            onClick={() => actions.setFilter(option)}>{option}</button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p>{todos.length ? `No ${filter.toLowerCase()} tasks.` : 'Add your first task above.'}</p>
      ) : (
        <ul>
          {visible.map((task) => (
            <li key={task.id}>
              <label>
                <input type='checkbox' checked={task.completed} onChange={() => {
                  actions.toggleTodo(task.id);
                  if (filter !== 'All') input.current?.focus();
                }} />
                <span>{task.text}</span>
              </label>
              <button aria-label={`Remove ${task.text}`} onClick={() => {
                actions.removeTodo(task.id);
                input.current?.focus();
              }}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.row}>
        <output>{remaining} remaining</output>
        {remaining < todos.length && (
          <button onClick={() => {
            actions.clearCompleted();
            input.current?.focus();
          }}>Clear completed</button>
        )}
      </div>
      <small>Tasks reset when you leave or reload this page.</small>
    </>
  );
}

const examples = [
  { name: 'demo', title: 'Counter', View: Counter, example: 'counter' },
  { name: 'todo', title: 'My tasks', View: Tasks, example: 'todo' },
] as const;

export default function Demo() {
  const [selected, setSelected] = useState<Example>();
  const trigger = useRef<HTMLButtonElement>(null);

  function closeCode() {
    setSelected(undefined);
    trigger.current?.focus();
  }

  return (
    <Layout title='Merkur Demo'>
      <main className={`${home.homepage} ${styles.demo}`}>
        <div className={styles.container}>
          <h1>Widgets <span>in action.</span></h1>
          <p>Increase the counter, then add a task. Each widget updates independently.</p>
          <div className={styles.grid}>
            {examples.map(({ name, title, View, example }) => (
              <section key={name} aria-label={title}>
                <div className={styles.bar} id={name === 'demo' ? 'description' : undefined}>
                  {name}@0.0.1
                </div>
                <div className={styles.panel}>
                  <h2>{title}</h2>
                  <BrowserOnly fallback={<Status />}>{() => <View />}</BrowserOnly>
                </div>
                <button
                  className={styles.trigger}
                  type='button'
                  aria-expanded={selected === example}
                  aria-controls={selected === example ? 'widget-code' : undefined}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setSelected(selected === example ? undefined : example);
                  }}>
                  <span aria-hidden='true'>&lt;/&gt; </span>
                  {selected === example ? 'Hide' : 'View'} {example} widget code
                </button>
              </section>
            ))}
          </div>
          {selected && (
            <WidgetCode key={selected} example={selected} onClose={closeCode} />
          )}
          <h2>How a widget runs in the browser</h2>
          <ol className={styles.lifecycle}>
            <li><strong>Create</strong>Core creates the widget and sets up its plugins.</li>
            <li><strong>Load</strong>The component plugin calls <code>load</code> for initial state.</li>
            <li><strong>Mount</strong>The view displays the widget for the first time.</li>
            <li><strong>Action</strong>A click calls a widget method that sets new state.</li>
            <li><strong>Update</strong>The view renders the latest state after each change.</li>
            <li><strong>Unmount</strong>The host removes the view and releases the instance.</li>
          </ol>
          <p>
            Actions and updates repeat while the widget is mounted. For a page
            that already contains widget HTML, see{' '}
            <Link to='/docs/integration-with-app#hydrate-server-side-rendering-widget-mpa'>
              server-side rendering and hydration
            </Link>.
          </p>
        </div>
      </main>
    </Layout>
  );
}
