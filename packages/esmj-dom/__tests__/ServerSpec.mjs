import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEsmjDomWidget,
  SERVER_UNSUPPORTED_MESSAGE,
} from '@merkur/esmj-dom/server';

test('server entry imports in Node and rejects widget creation explicitly', async () => {
  const createWidget = createEsmjDomWidget({
    name: 'esmj-dom-server-test',
    version: '0.0.0',
    viewFactory: async () => ({ View: () => 'unused' }),
  });

  await assert.rejects(createWidget({}), {
    message: SERVER_UNSUPPORTED_MESSAGE,
  });
});
