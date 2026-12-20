import { createMerkurWidget } from '@merkur/core';
import {
  httpClientPlugin,
  setDefaultConfig,
  getDefaultTransformers,
  transformHeaders,
  transformBody,
  transformQuery,
  transformTimeout,
} from '../index';

describe('createWidget method with http client plugin', () => {
  let widget = null;
  let Response = null;

  beforeEach(async () => {
    widget = await createMerkurWidget({
      $plugins: [httpClientPlugin],
      name: 'my-widget',
      version: '1.0.0',
      props: {
        param: 1,
        containerSelector: '.container',
      },
      assets: [
        {
          type: 'script',
          source: 'http://www.example.com/static/1.0.0/widget.js',
        },
      ],
    });

    function transformInCache(widget) {
      widget.$in.httpClient.cache = {};
      return {
        async transformResponse(widget, request, response) {
          if (request.cache) {
            widget.$in.httpClient.cache[request.url] = response;
          }

          return [request, response];
        },
      };
    }

    function transformOutCache(widget) {
      widget.$in.httpClient.cache = {};
      return {
        async transformRequest(widget, request, response) {
          if (!widget.$in.httpClient.cache[request.url] || !request.cache) {
            return [request, response];
          }

          return [request, widget.$in.httpClient.cache[request.url]];
        },
      };
    }

    setDefaultConfig(widget, {
      baseUrl: 'http://localhost:4444',
      transformers: [
        transformInCache(widget),
        ...getDefaultTransformers(),
        transformOutCache(widget),
      ],
    });

    Response = {
      json() {
        return Promise.resolve({ message: 'text' });
      },
      ok: true,
      headers: {
        get() {
          return 'application/json';
        },
      },
      status: 200,
    };
  });

  it('should create empty widget', async () => {
    expect(widget).toMatchInlineSnapshot(`
{
  "$dependencies": {
    "AbortController": [Function],
    "fetch": [Function],
  },
  "$external": {},
  "$in": {
    "httpClient": {
      "cache": {},
      "defaultConfig": {
        "baseUrl": "http://localhost:4444",
        "headers": {},
        "method": "GET",
        "query": {},
        "timeout": 15000,
        "transformers": [
          {
            "transformResponse": [Function],
          },
          {
            "transformRequest": [Function],
          },
          {
            "transformRequest": [Function],
            "transformResponse": [Function],
          },
          {
            "transformRequest": [Function],
          },
          {
            "transformRequest": [Function],
          },
          {
            "transformRequest": [Function],
          },
        ],
      },
    },
  },
  "$plugins": [
    {
      "create": [Function],
      "setup": [Function],
    },
  ],
  "create": [Function],
  "http": {
    "request": [Function],
  },
  "name": "my-widget",
  "setup": [Function],
  "version": "1.0.0",
}
`);
  });

  describe('API request', () => {
    beforeEach(() => {
      widget.$dependencies.fetch = jest.fn(() => Promise.resolve(Response));
    });

    it('should generate absolute url', async () => {
      const { request } = await widget.http.request({
        path: '/path/to/url',
      });

      expect(request.url).toMatchInlineSnapshot(
        `"http://localhost:4444/path/to/url"`,
      );
    });

    it.each([
      ['http://base.com/', '/route/id'],
      ['http://base.com', '/route/id'],
      ['http://base.com', 'route/id'],
      ['http://base.com/', 'route/id'],
    ])('joins %s and %s with one slash', async (baseUrl, path) => {
      const { request } = await widget.http.request({ baseUrl, path });
      expect(request.url).toBe('http://base.com/route/id');
    });

    it('should generate absolute url with query', async () => {
      const { request } = await widget.http.request({
        path: '/path?c=d',
      });

      expect(request.url).toMatchInlineSnapshot(
        `"http://localhost:4444/path?c=d"`,
      );
    });

    it('should generate new query string', async () => {
      const { request } = await widget.http.request({
        path: '/path',
        query: { a: 'b' },
      });

      expect(request.url).toMatchInlineSnapshot(
        `"http://localhost:4444/path?a=b"`,
      );
    });

    it('should generate add query string to existing one', async () => {
      const { request } = await widget.http.request({
        path: '/path?c=d',
        query: { a: 'b' },
      });

      expect(request.url).toMatchInlineSnapshot(
        `"http://localhost:4444/path?c=d&a=b"`,
      );
    });

    it('should send body', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path?c=d',
        body: { a: 'b' },
        headers: {
          'Content-Type': 'application/json',
        },
      });

      expect(request.body).toMatchInlineSnapshot(`"{"a":"b"}"`);
    });

    it('should send body with lowercase header content-type', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path?c=d',
        body: { a: 'b' },
        headers: {
          'content-type': 'application/json',
        },
      });

      expect(request.body).toMatchInlineSnapshot(`"{"a":"b"}"`);
    });

    it('should set default Content-Type application/json for POST with body', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: { a: 'b' },
        headers: {},
      });

      expect(request.headers.get('Content-Type')).toBe('application/json');
      expect(request.body).toMatchInlineSnapshot(`"{"a":"b"}"`);
    });

    it('should not override explicit Content-Type when body is present', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: 'raw text',
        headers: {
          'Content-Type': 'text/plain',
        },
      });

      expect(request.headers.get('Content-Type')).toBe('text/plain');
      expect(request.body).toBe('raw text');
    });

    it('should not set default Content-Type for GET with body', async () => {
      const { request } = await widget.http.request({
        method: 'GET',
        path: '/path',
        body: { a: 'b' },
        headers: {},
      });

      expect(request.headers.get('Content-Type')).toBeNull();
    });

    it('should set default Content-Type when headers is a Headers instance', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: { a: 'b' },
        headers: new Headers(),
      });

      expect(request.headers.get('Content-Type')).toBe('application/json');
      expect(request.body).toMatchInlineSnapshot(`"{"a":"b"}"`);
    });

    it('should serialize body when headers is a Headers instance with Content-Type', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: { a: 'b' },
        headers: new Headers({ 'Content-Type': 'application/json' }),
      });

      expect(request.headers.get('content-type')).toBe('application/json');
      expect(request.body).toMatchInlineSnapshot(`"{"a":"b"}"`);
    });

    it('should not override Content-Type when headers is a Headers instance with custom type', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: 'raw',
        headers: new Headers({ 'Content-Type': 'text/plain' }),
      });

      expect(request.headers.get('content-type')).toBe('text/plain');
      expect(request.body).toBe('raw');
    });

    it('should preserve existing entries when headers is a Headers instance', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: { a: 'b' },
        headers: new Headers({
          Authorization: 'Bearer token',
          'X-Request-ID': '42',
        }),
      });

      expect(request.headers.get('Authorization')).toBe('Bearer token');
      expect(request.headers.get('X-Request-ID')).toBe('42');
      expect(request.headers.get('Content-Type')).toBe('application/json');
    });

    it('should not set default Content-Type for FormData body', async () => {
      const formData = new FormData();
      formData.append('file', 'data');

      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: formData,
        headers: {},
      });

      expect(request.headers.get('Content-Type')).toBeNull();
      expect(request.body).toBe(formData);
    });

    it('should not set default Content-Type for string body', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: 'plain text',
        headers: {},
      });

      expect(request.headers.get('Content-Type')).toBeNull();
      expect(request.body).toBe('plain text');
    });

    it('should not JSON-stringify a string body even if Content-Type is application/json', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: '{"already":"serialized"}',
        headers: { 'Content-Type': 'application/json' },
      });

      expect(request.body).toBe('{"already":"serialized"}');
    });

    it('should set default Content-Type for plain object body', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: { a: 1 },
        headers: {},
      });

      expect(request.headers.get('Content-Type')).toBe('application/json');
      expect(request.body).toBe('{"a":1}');
    });

    it('should set default Content-Type for array body', async () => {
      const { request } = await widget.http.request({
        method: 'POST',
        path: '/path',
        body: [1, 2, 3],
        headers: {},
      });

      expect(request.headers.get('Content-Type')).toBe('application/json');
      expect(request.body).toBe('[1,2,3]');
    });

    it('should not throw when headers is null and transformHeaders is omitted', async () => {
      setDefaultConfig(widget, {
        transformers: [transformBody(), transformQuery(), transformTimeout()],
      });

      await expect(
        widget.http.request({
          method: 'POST',
          path: '/path',
          body: { a: 1 },
          headers: null,
        }),
      ).resolves.toBeDefined();
    });
  });

  describe('cancellation and settlement', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('times out only the request whose deadline has elapsed', async () => {
      widget.$dependencies.fetch = jest.fn(
        (url, { signal }) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => resolve(Response), 10);
            signal.addEventListener('abort', () => {
              clearTimeout(timer);
              reject(signal.reason);
            });
          }),
      );
      const short = widget.http.request({ timeout: 5 });
      const long = widget.http.request({ timeout: 15 });
      const rejected = expect(short).rejects.toMatchObject({
        abortReason: { name: 'TimeoutError' },
        response: null,
      });
      await jest.advanceTimersByTimeAsync(4);
      expect(widget.$dependencies.fetch).toHaveBeenCalledTimes(2);
      expect(widget.$dependencies.fetch.mock.calls[0][1].signal.aborted).toBe(
        false,
      );
      await jest.advanceTimersByTimeAsync(1);
      await rejected;
      await jest.advanceTimersByTimeAsync(5);
      await expect(long).resolves.toMatchObject({ response: { status: 200 } });
      expect(jest.getTimerCount()).toBe(0);
    });

    it('passes through the caller signal without a timer when disabled', async () => {
      const caller = new AbortController();
      widget.$dependencies.fetch = jest.fn(() => {
        expect(jest.getTimerCount()).toBe(0);
        return Response;
      });
      const { request } = await widget.http.request({
        signal: caller.signal,
        timeout: undefined,
      });
      expect(request.signal).toBe(caller.signal);
    });

    it.each([true, false])(
      'preserves caller cancellation (already aborted: %s)',
      async (early) => {
        const caller = new AbortController();
        const reason = Object.freeze(new Error('Account changed'));
        if (early) caller.abort(reason);
        widget.$dependencies.fetch = jest.fn((url, { signal }) => {
          if (!early) caller.abort(reason);
          return Promise.reject(signal.reason);
        });

        const error = await widget.http
          .request({ signal: caller.signal })
          .catch((e) => e);
        expect(error.abortReason).toBe(reason);
        expect(error.request.signal.reason).toBe(reason);
        expect(error.cause.response).toBeNull();
        expect(jest.getTimerCount()).toBe(0);
      },
    );

    it.each([true, false])(
      'forwards a string reason during body reading (native composition: %s)',
      async (native) => {
        const caller = new AbortController();
        const any = AbortSignal.any;
        if (!native) AbortSignal.any = undefined;
        widget.$dependencies.fetch = jest.fn((url, { signal }) => ({
          ...Response,
          json() {
            caller.abort('account changed');
            return Promise.reject(signal.reason);
          },
        }));
        try {
          await expect(
            widget.http.request({ signal: caller.signal }),
          ).rejects.toMatchObject({
            name: 'AbortError',
            abortReason: 'account changed',
            request: { signal: { aborted: true, reason: 'account changed' } },
          });
          expect(jest.getTimerCount()).toBe(0);
        } finally {
          AbortSignal.any = any;
        }
      },
    );

    it('keeps the first timeout reason during body reading', async () => {
      const caller = new AbortController();
      widget.$dependencies.fetch = jest.fn((url, { signal }) => ({
        ...Response,
        json() {
          jest.advanceTimersByTime(10);
          expect(signal.aborted).toBe(true);
          caller.abort('too late');
          return Promise.reject(new Error('Body read aborted'));
        },
      }));
      const error = await widget.http
        .request({ signal: caller.signal, timeout: 10 })
        .catch((e) => e);
      expect(error.abortReason.name).toBe('TimeoutError');
      expect(error.request.signal.reason).toBe(error.abortReason);
    });

    it('settles with the parsed response and releases the timer', async () => {
      const settled = jest.fn();
      widget.$dependencies.fetch = jest.fn((url, request) => {
        request.onSettled.push(settled);
        return Response;
      });
      const { request, response } = await widget.http.request({});
      expect(settled).toHaveBeenCalledWith(request, response);
      expect(settled).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
    });

    it('clears the timeout before awaiting a slow settlement callback', async () => {
      widget.$dependencies.fetch = jest.fn(() => Response);
      const { request } = await widget.http.request({
        timeout: 10,
        onSettled: [async () => jest.advanceTimersByTimeAsync(20)],
      });
      expect(request.signal.aborted).toBe(false);
    });

    it('removes the fallback listener before settling a failed body read', async () => {
      const any = AbortSignal.any;
      const caller = new AbortController();
      const failure = new SyntaxError('Invalid JSON');
      const settled = jest.fn(() => caller.abort());
      const response = { ...Response, json: () => Promise.reject(failure) };
      widget.$dependencies.fetch = jest.fn(() => response);
      try {
        AbortSignal.any = undefined;
        await expect(
          widget.http.request({ signal: caller.signal, onSettled: [settled] }),
        ).rejects.toBe(failure);
        const request = widget.$dependencies.fetch.mock.calls[0][1];
        expect(settled).toHaveBeenCalledWith(request, response);
        expect(request.signal.aborted).toBe(false);
        expect(jest.getTimerCount()).toBe(0);
      } finally {
        AbortSignal.any = any;
      }
    });

    it('settles with the original request if the request stage fails', async () => {
      const settled = jest.fn();
      const failure = new Error('Request failed');
      const transformers = [
        ...getDefaultTransformers(),
        {
          transformRequest(widget, request, response) {
            request.onSettled.push(settled);
            return [{ ...request, marker: 'intermediate' }, response];
          },
        },
        { transformRequest: () => Promise.reject(failure) },
      ];
      await expect(
        widget.http.request({ transformers, marker: 'original' }),
      ).rejects.toBe(failure);
      expect(settled).toHaveBeenCalledWith(
        expect.objectContaining({ marker: 'original' }),
        null,
      );
      expect(settled.mock.calls[0][0].url).toBeUndefined();
      expect(jest.getTimerCount()).toBe(0);
    });

    it('awaits default callbacks in order on every request', async () => {
      const calls = [];
      setDefaultConfig(widget, {
        onSettled: [
          async ({ path }) => {
            await Promise.resolve();
            calls.push(`first:${path}`);
          },
          ({ path }) => calls.push(`second:${path}`),
        ],
      });
      widget.$dependencies.fetch = jest.fn(() => Response);
      await widget.http.request({ path: '/a' });
      await widget.http.request({ path: '/b' });
      expect(calls).toEqual(['first:/a', 'second:/a', 'first:/b', 'second:/b']);
    });

    it('settles and clears the timer even if transformError throws', async () => {
      const settled = jest.fn();
      const failure = new Error('Error transformer failed');
      widget.$dependencies.fetch = jest.fn(() => Promise.reject(new Error()));
      const transformers = [
        ...getDefaultTransformers(),
        { transformError: () => Promise.reject(failure) },
      ];
      await expect(
        widget.http.request({ transformers, onSettled: [settled] }),
      ).rejects.toBe(failure);
      expect(settled).toHaveBeenCalledWith(
        widget.$dependencies.fetch.mock.calls[0][1],
        null,
      );
      expect(jest.getTimerCount()).toBe(0);
    });

    it('reports a thrown callback without rejecting a successful request', async () => {
      const report = jest.spyOn(console, 'error').mockImplementation(() => {});
      const failure = new Error('Callback failed');
      widget.$dependencies.fetch = jest.fn(() => Response);
      const { response } = await widget.http.request({
        onSettled: [
          () => {
            throw failure;
          },
        ],
      });
      expect(response.body).toEqual({ message: 'text' });
      expect(report).toHaveBeenCalledWith(expect.any(String), failure);
      expect(jest.getTimerCount()).toBe(0);
    });

    it('runs remaining callbacks without losing a failed fetch', async () => {
      const report = jest.spyOn(console, 'error').mockImplementation(() => {});
      const last = jest.fn();
      const failure = new Error('Network failure');
      const callbackError = new Error('Callback failure');
      widget.$dependencies.fetch = jest.fn((url, request) => {
        request.onSettled.push(() => Promise.reject(callbackError), last);
        throw failure;
      });
      const error = await widget.http.request({}).catch((e) => e);
      expect(error).toBe(failure);
      expect(report).toHaveBeenCalledWith(expect.any(String), callbackError);
      expect(last).toHaveBeenCalledWith(failure.request, null);
      expect(jest.getTimerCount()).toBe(0);
    });
  });

  describe('API response', () => {
    beforeEach(() => {
      widget.$dependencies.fetch = jest.fn(() => Promise.resolve(Response));
    });

    it('should add parsed body to response', async () => {
      const { response } = await widget.http.request({
        path: '/path',
      });

      expect(response.body).toMatchInlineSnapshot(`
        {
          "message": "text",
        }
      `);
    });

    it('skips both body readers for a 204 response', async () => {
      const empty = {
        ...Response,
        status: 204,
        json: jest.fn(),
        text: jest.fn(),
      };
      widget.$dependencies.fetch.mockResolvedValueOnce(empty);
      const { response } = await widget.http.request({});
      expect(response).toBe(empty);
      expect(empty.json).not.toHaveBeenCalled();
      expect(empty.text).not.toHaveBeenCalled();
    });

    it('reads text/plain responses as text', async () => {
      widget.$dependencies.fetch.mockResolvedValueOnce(
        new globalThis.Response('plain text'),
      );
      const { response } = await widget.http.request({});
      expect(response.body).toBe('plain text');
    });

    it('settles a cached response without a second fetch', async () => {
      const settled = jest.fn();
      const { response } = await widget.http.request({
        path: '/path',
        cache: true,
      });
      const { request, response: cachedResponse } = await widget.http.request({
        path: '/path',
        cache: true,
        onSettled: [settled],
      });

      expect(response).toEqual(cachedResponse);
      expect(widget.$dependencies.fetch).toHaveBeenCalledTimes(1);
      expect(settled).toHaveBeenCalledTimes(1);
      expect(settled).toHaveBeenCalledWith(request, cachedResponse);
    });

    it.each([
      [200, new SyntaxError('Invalid JSON')],
      [401, new TypeError('Body read failed')],
    ])('preserves the body error on HTTP %i', async (status, error) => {
      const transformError = jest.fn();
      widget.$dependencies.fetch.mockResolvedValueOnce({
        ...Response,
        ok: status === 200,
        status,
        json: () => Promise.reject(error),
      });

      await expect(
        widget.http.request({
          path: '/data',
          transformers: [...getDefaultTransformers(), { transformError }],
        }),
      ).rejects.toBe(error);
      expect(transformError).not.toHaveBeenCalled();
    });

    it('preserves the 401 and original syntax error for malformed JSON', async () => {
      const parseError = new SyntaxError('Invalid JSON');
      const transformError = jest.fn((widget, error, request) => [
        error,
        request,
      ]);
      widget.$dependencies.fetch.mockResolvedValueOnce({
        ...Response,
        ok: false,
        status: 401,
        json: () => Promise.reject(parseError),
      });
      const result = widget.http.request({
        path: '/private',
        transformers: [...getDefaultTransformers(), { transformError }],
      });
      await expect(result).rejects.toThrow('Received 401 status code');
      const error = await result.catch((e) => e);
      expect(error.response).toMatchObject({ status: 401, body: null });
      expect(error.cause.response).toBe(error.response);
      expect(error.cause.request).toBe(error.request);
      expect(error.cause.parseError).toBe(parseError);
      expect(transformError).toHaveBeenCalledWith(widget, error, error.request);
    });

    it.each([401, 500])(
      'rejects HTTP %i and settles with the parsed error body',
      async (status) => {
        const settled = jest.fn();
        const transformError = jest.fn();
        widget.$dependencies.fetch.mockResolvedValueOnce({
          ...Response,
          ok: false,
          status,
        });
        const result = widget.http.request({
          path: '/path',
          transformers: [...getDefaultTransformers(), { transformError }],
          onSettled: [settled],
        });
        const request = expect.objectContaining({
          url: 'http://localhost:4444/path',
        });
        const response = expect.objectContaining({
          ok: false,
          status,
          body: { message: 'text' },
          headers: Response.headers,
        });
        await expect(result).rejects.toMatchObject({
          request,
          response,
          cause: { request, response },
        });
        expect(settled).toHaveBeenCalledTimes(1);
        expect(settled).toHaveBeenCalledWith(request, response);
        expect(transformError).not.toHaveBeenCalled();
      },
    );
  });

  describe('transformError', () => {
    let errorTransformerSpy;

    beforeEach(() => {
      errorTransformerSpy = jest.fn((widget, error, request) => [
        error,
        request,
      ]);

      setDefaultConfig(widget, {
        transformers: [
          ...getDefaultTransformers(),
          {
            transformError: errorTransformerSpy,
          },
        ],
      });

      widget.$dependencies.fetch = jest.fn(() => Promise.resolve(Response));
    });

    it('should call transformError on fetch network error', async () => {
      const networkError = new Error('Network failure');
      widget.$dependencies.fetch = jest.fn(() => Promise.reject(networkError));

      await expect(widget.http.request({ path: '/path' })).rejects.toThrow(
        'Network failure',
      );

      expect(errorTransformerSpy).toHaveBeenCalledWith(
        widget,
        networkError,
        expect.objectContaining({ url: 'http://localhost:4444/path' }),
      );
    });

    it('should call transformError with the fully transformed request object', async () => {
      const networkError = new Error('fail');
      widget.$dependencies.fetch = jest.fn(() => Promise.reject(networkError));

      await widget.http.request({ path: '/path' }).catch(() => {});

      const [, , requestArg] = errorTransformerSpy.mock.calls[0];
      expect(requestArg.url).toBe('http://localhost:4444/path');
      expect(requestArg.method).toBe('GET');
    });

    it('should still throw after transformError runs', async () => {
      widget.$dependencies.fetch = jest.fn(() =>
        Promise.reject(new Error('boom')),
      );

      await expect(widget.http.request({ path: '/path' })).rejects.toThrow(
        'boom',
      );
    });

    it('should enrich thrown error with cause, request and response', async () => {
      const networkError = new Error('Network failure');
      widget.$dependencies.fetch = jest.fn(() => Promise.reject(networkError));

      const thrownError = await widget.http
        .request({ path: '/path' })
        .catch((e) => e);

      expect(thrownError.cause).toEqual({
        request: expect.objectContaining({ url: 'http://localhost:4444/path' }),
        response: null,
      });
      expect(thrownError.request).toEqual(
        expect.objectContaining({ url: 'http://localhost:4444/path' }),
      );
      expect(thrownError.response).toBeNull();
    });

    it('should not call transformError on successful fetch', async () => {
      await widget.http.request({ path: '/path' });

      expect(errorTransformerSpy).not.toHaveBeenCalled();
    });

    it('should not call transformError when response is already set by transformRequest', async () => {
      setDefaultConfig(widget, {
        transformers: [
          {
            transformRequest(widget, request) {
              return [request, Response];
            },
            transformError: errorTransformerSpy,
          },
        ],
      });

      widget.$dependencies.fetch = jest.fn(() =>
        Promise.reject(new Error('never')),
      );

      await widget.http.request({ path: '/path' });

      expect(errorTransformerSpy).not.toHaveBeenCalled();
      expect(widget.$dependencies.fetch).not.toHaveBeenCalled();
    });
  });
});

describe('transformHeaders', () => {
  const transformer = transformHeaders();

  it('should normalize a plain object to a Headers instance', async () => {
    const [result] = await transformer.transformRequest(
      null,
      { headers: { Authorization: 'Bearer token' } },
      null,
    );

    expect(result.headers).toBeInstanceOf(Headers);
    expect(result.headers.get('Authorization')).toBe('Bearer token');
  });

  it('should normalize a Headers instance to a new Headers instance', async () => {
    const input = new Headers({ 'X-Custom': 'value' });
    const [result] = await transformer.transformRequest(
      null,
      { headers: input },
      null,
    );

    expect(result.headers).toBeInstanceOf(Headers);
    expect(result.headers.get('X-Custom')).toBe('value');
  });

  it('should normalize null headers to an empty Headers instance', async () => {
    const [result] = await transformer.transformRequest(
      null,
      { headers: null },
      null,
    );

    expect(result.headers).toBeInstanceOf(Headers);
    expect([...result.headers.entries()]).toHaveLength(0);
  });

  it('should preserve the response unchanged', async () => {
    const response = { ok: true };
    const [, resultResponse] = await transformer.transformRequest(
      null,
      { headers: {} },
      response,
    );

    expect(resultResponse).toBe(response);
  });
});
