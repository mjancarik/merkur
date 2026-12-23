<script>
  import { getContext } from 'svelte';

  const widget = getContext('widget');
  // biome-ignore lint/correctness/noUnusedVariables: Svelte uses this store through $state in the markup.
  const state = getContext('state');
</script>


<div>
  <h3>Counter widget:</h3>
  <p>Count: <span id="counter">{$state.counter}</span></p>
  <button type="button" on:click={widget.onClick}>
    increase counter
  </button>
  <button type="button" on:click={widget.onReset}>
    reset counter
  </button>
</div>
  
