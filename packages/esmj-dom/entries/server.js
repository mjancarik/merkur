import { createEsmjDomWidget } from '@merkur/esmj-dom/server';

import widgetProperties from '@widget';

export const createWidget = createEsmjDomWidget({
  ...widgetProperties,
});
