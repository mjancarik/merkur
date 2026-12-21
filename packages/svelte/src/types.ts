import { Widget } from '@merkur/core';
import { WidgetProps, WidgetState } from '@merkur/plugin-component';
import type { Component } from 'svelte';

export interface RenderParams {
  widget: Widget;
  state: WidgetState;
  props: WidgetProps;
}

declare module '@merkur/plugin-component' {
  interface ViewType extends Component<RenderParams> {}
}
