import { WidgetParams, createMerkurWidget, defineWidget } from '@merkur/core';
import { SSRMountResult, ViewType } from '@merkur/plugin-component';
import { render } from 'svelte/server';
import { RenderParams } from '../types';

/**
 * Server Factory for creating merkur widgets with svelte renderer.
 */
export function createSvelteWidget({
  viewFactory,
  ...restProps
}: Parameters<typeof defineWidget>[0]) {
  return (widgetParams: WidgetParams) =>
    createMerkurWidget({
      ...restProps,
      ...widgetParams,
      async mount(widget) {
        const {
          View: MainView,
          ErrorView,
          slot = {},
        } = await viewFactory(widget);

        const renderParams: RenderParams = {
          widget,
          state: widget.state,
          props: widget.props,
        };

        const renderView = (View: ViewType): string => {
          // @ts-expect-error the @merkur/plugin-error is optional
          if (widget?.error?.status) {
            return ErrorView
              ? render(ErrorView, { props: renderParams }).body
              : '';
          }

          return render(View, { props: renderParams }).body;
        };

        return {
          html: renderView(MainView),
          slot: Object.keys(slot).reduce<SSRMountResult['slot']>((acc, cur) => {
            acc[cur] = {
              name: slot[cur].name,
              containerSelector: slot[cur].containerSelector,
              html: renderView(slot[cur].View),
            };

            return acc;
          }, {}),
        };
      },
    });
}
