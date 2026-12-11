import type { WidgetParams, defineWidget } from '@merkur/core';

export const SERVER_UNSUPPORTED_MESSAGE =
  '@merkur/esmj-dom is client-only and does not support server rendering or hydration.';

/**
 * Creates an explicitly unsupported server-side widget factory.
 *
 * This function is safe to import in Node.js. Invoking its returned factory
 * rejects, so an unsupported SSR request cannot silently produce empty HTML.
 */
export function createEsmjDomWidget(
  _widgetDefinition: Parameters<typeof defineWidget>[0],
) {
  return async (_widgetParams: WidgetParams): Promise<never> => {
    throw new Error(SERVER_UNSUPPORTED_MESSAGE);
  };
}
