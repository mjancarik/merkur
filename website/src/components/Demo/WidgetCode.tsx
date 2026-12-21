import React, { useEffect, useRef, useState } from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import CodeBlock from '@theme/CodeBlock';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import { runtimeScripts } from './useWidget';
import styles from './WidgetCode.module.css';

const counterView = `export function counterView(root) {
  const count = document.createElement('output');
  const increase = document.createElement('button');
  const reset = document.createElement('button');
  increase.textContent = 'Increase';
  reset.textContent = 'Reset';

  return {
    render(widget) {
      if (!root.contains(count)) {
        increase.onclick = () => widget.increase();
        reset.onclick = () => widget.reset();
        root.replaceChildren(count, increase, reset);
      }
      count.textContent = widget.state.counter;
    },
    remove() {
      root.replaceChildren();
    },
  };
}`;

const actions = `// With a mounted task widget:
await todo.addTodo('Build a widget');
const task = todo.state.todos.at(-1);

await todo.toggleTodo(task.id);
await todo.setFilter('Completed');
await todo.removeTodo(task.id);
await todo.setFilter('All');
await todo.clearCompleted();`;

const scripts = Object.values(runtimeScripts)
  .map((url) => `<script src="${url}"></script>`)
  .join('\n');

const counterHost = `import { counterDefinition } from './counter.js';
import { counterView } from './view.js';

const { getMerkur, createMerkurWidget } = window.Merkur.Core;
const registry = getMerkur();

async function start(definition) {
  const { name, version } = definition;
  registry.register({ name, version, createWidget: createMerkurWidget });
  const widget = await registry.create(definition);
  await widget.mount();
  return widget;
}

const view = counterView(document.querySelector('#counter'));`;

const bothHost = `import { todoDefinition } from './todo.js';
${counterHost}
const summary = document.querySelector('#tasks');
const taskView = {
  render(widget) {
    const remaining = widget.state.todos.filter(task => !task.completed);
    summary.textContent = remaining.length + ' remaining';
  },
  remove() {
    summary.replaceChildren();
  },
};

const [counter, todo] = await Promise.all([
  start(counterDefinition(view)),
  start(todoDefinition(taskView)),
]);
await todo.addTodo('Try the counter');`;

export type Example = 'counter' | 'todo';

function Definition({ example }: { example: Example }) {
  const url = useBaseUrl(`/demo/${example}.js`);
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`Source request: ${response.status}`);
      const text = await response.text();
      if (!text.includes(`export function ${example}Definition`)) {
        throw new Error(`Unexpected source at ${url}`);
      }
      setSource(text);
    }
    load().catch((error) => {
      if (controller.signal.aborted) return;
      console.error(error);
      setFailed(true);
    });
    return () => controller.abort();
  }, [url, example]);

  if (failed) {
    return <p role='alert'>Could not load the code. <a href={url}>Open the source file</a>.</p>;
  }
  if (!source) return <p role='status'>Loading widget code...</p>;
  return <CodeBlock language='js' title={`${example}.js`}>{source}</CodeBlock>;
}

export default function WidgetCode({ example, onClose }: {
  example: Example;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const todo = example === 'todo';

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: 'start' });
  }, []);

  return (
    <section ref={panel} tabIndex={-1} id='widget-code' className={styles.reader}
      aria-labelledby='code-heading' onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}>
      <div className={styles.heading}>
        <h2 id='code-heading'>{todo ? 'Task list' : 'Counter'} widget</h2>
        <button type='button' onClick={onClose}>Close</button>
      </div>
      <Tabs defaultValue='widget'>
        <TabItem value='widget' label='Widget'>
          <p>
            This is the definition running above. The host supplies the view.
            The <Link to='/docs/component-plugin'>component plugin</Link> loads
            initial state and calls <code>update</code> after a state change.
          </p>
          <Definition example={example} />
          <p>
            {todo ? 'When you check a task, ' : 'When you click Increase, '}
            Merkur passes the widget as the first argument to{' '}
            <code>{todo ? 'toggleTodo' : 'increase'}</code>. The view only supplies
            {todo ? ' the task ID.' : ' the click, with no arguments.'}
          </p>
        </TabItem>
        <TabItem value='view' label={todo ? 'Actions' : 'View'}>
          {todo ? (
            <>
              <p>
                Call these methods from any view. Try the sequence after mounting
                both widgets in the Integration example.
              </p>
              <CodeBlock language='js'>{actions}</CodeBlock>
            </>
          ) : (
            <>
              <p>
                The demo uses React. This alternative uses the same definition
                with plain DOM elements, updating only the number on each click.
              </p>
              <CodeBlock language='js' title='view.js'>{counterView}</CodeBlock>
            </>
          )}
        </TabItem>
        <TabItem value='host' label='Integration'>
          <p>
            Save the counter’s Widget and View files as <code>counter.js</code> and{' '}
            <code>view.js</code>{todo && <> and the task definition as <code>todo.js</code></>}.
            {' '}Serve them alongside these files over HTTP.
            {todo && ' This smaller task view shows only the remaining count.'}
          </p>
          <CodeBlock language='html' title='index.html'>
            {`<div id="counter"></div>\n${todo ? '<output id="tasks"></output>\n' : ''}${scripts}
<script type="module" src="./host.js"></script>`}
          </CodeBlock>
          <p>Register each factory by name and version, create an instance, then mount it.</p>
          <CodeBlock language='js' title='host.js'>
            {todo ? bothHost : `${counterHost}\nconst counter = await start(counterDefinition(view));`}
          </CodeBlock>
          <p>Run this only when the host removes the {todo ? 'widgets' : 'widget'}:</p>
          <CodeBlock language='js'>
            {todo ? 'await Promise.all([counter.unmount(), todo.unmount()]);' : 'await counter.unmount();'}
          </CodeBlock>
        </TabItem>
      </Tabs>
      <div className={styles.links}>
        <Link to='/docs/merkur-widget-api'>Widget API</Link>
        <Link to='/docs/component-plugin'>Component plugin</Link>
        <Link to='/docs/integration-with-app'>Integration guide</Link>
      </div>
    </section>
  );
}
