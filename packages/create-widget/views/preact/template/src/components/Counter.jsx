import { useContext } from 'preact/hooks';

import WidgetContext from './WidgetContext';

export default function Counter({ counter }) {
  const widget = useContext(WidgetContext);

  return (
    <div>
      <h3>Counter widget:</h3>
      <p>Count: {counter}</p>
      <button type='button' onClick={widget.onClick}>
        increase counter
      </button>
      <button type='button' onClick={widget.onReset}>
        reset counter
      </button>
    </div>
  );
}
