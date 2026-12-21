import {
  createEsmjDomWidget,
  SERVER_UNSUPPORTED_MESSAGE,
} from '@merkur/esmj-dom/server';

describe('createEsmjDomWidget on the server', () => {
  it('should reject widget creation in Node', async () => {
    const createWidget = createEsmjDomWidget({
      name: 'esmj-dom-server-test',
      version: '0.0.0',
      viewFactory: async () => ({ View: () => 'unused' }),
    });

    await expect(createWidget({})).rejects.toMatchObject({
      message: SERVER_UNSUPPORTED_MESSAGE,
    });
  });
});
