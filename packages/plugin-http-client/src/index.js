import { assignMissingKeys, bindWidgetToFunctions } from '@merkur/core';

const CONTENT_TYPE_HEADER = 'Content-Type';
const CONTENT_TYPE_JSON = 'application/json';

function isJsonSerializable(body) {
  if (body === null || typeof body !== 'object') return false;
  const proto = Object.getPrototypeOf(body);
  return proto === Object.prototype || proto === null || Array.isArray(body);
}

export function setDefaultConfig(widget, newDefaultConfig) {
  widget.$in.httpClient.defaultConfig = {
    ...widget.$in.httpClient.defaultConfig,
    ...newDefaultConfig,
  };
}

export function getDefaultTransformers(widget) {
  return [
    transformHeaders(widget),
    transformBody(widget),
    transformQuery(widget),
    transformTimeout(widget),
  ];
}
export function httpClientPlugin() {
  return {
    async setup(widget) {
      assignMissingKeys(widget, httpClientAPI());

      widget.$in.httpClient = {
        defaultConfig: {
          method: 'GET',
          transformers: getDefaultTransformers(widget),
          headers: {},
          query: {},
          timeout: 15000,
        },
      };

      widget.$dependencies.fetch = getFetchAPI();
      widget.$dependencies.AbortController = AbortController;

      return widget;
    },
    async create(widget) {
      bindWidgetToFunctions(widget, widget.http);
      return widget;
    },
  };
}

function httpClientAPI() {
  return {
    http: {
      async request(widget, requestConfig) {
        let response = null;
        let request = {
          ...widget.$in.httpClient.defaultConfig,
          ...requestConfig,
        };
        const transformers = request.transformers;
        const onSettled = [...(request.onSettled ?? [])];
        request.onSettled = onSettled;

        try {
          [request, response] = await runTransformers(
            widget,
            transformers,
            'transformRequest',
            request,
            response,
          );
          try {
            if (request.signal?.aborted) throw request.signal.reason;
            if (!response) {
              response = await widget.$dependencies.fetch(request.url, request);
            }
            [request, response] = await runTransformers(
              widget,
              transformers,
              'transformResponse',
              request,
              response,
            );
          } catch (failure) {
            let error = failure;
            const { signal } = request;
            const aborted = signal?.aborted;
            const malformed = response && failure instanceof HttpError;
            if (response && !aborted && !malformed) throw error;
            if (aborted) {
              // Fetch may reject with the caller's own (possibly frozen) reason.
              const abort = new Error(error?.message ?? 'Request aborted');
              abort.name =
                signal.reason?.name === 'TimeoutError'
                  ? 'TimeoutError'
                  : 'AbortError';
              abort.abortReason = signal.reason;
              error = abort;
            }
            [error, request] = await runTransformers(
              widget,
              transformers,
              'transformError',
              error,
              request,
            );
            if (malformed && !aborted) throw error;
            if (aborted) error.abortReason = signal.reason;
            error.cause = { request, response: null };
            error.request = request;
            error.response = null;
            throw error;
          }

          if (!response.ok) throw new HttpError(request, response);

          return { request, response };
        } finally {
          for (const callback of onSettled.splice(0)) {
            try {
              await callback(request, response);
            } catch (error) {
              console.error('HTTP onSettled callback failed:', error);
            }
          }
        }
      },
    },
  };
}

async function runTransformers(widget, transformers, method, ...rest) {
  for (const transformer of transformers) {
    if (typeof transformer[method] === 'function') {
      rest = await transformer[method](widget, ...rest);
    }
  }

  return rest;
}

class HttpError extends Error {
  constructor(request, response, parseError) {
    const cause = { request, response };
    if (parseError) cause.parseError = parseError;
    super(
      `Received ${response.status} status code when requesting ${request.url}`,
      { cause },
    );
    this.request = request;
    this.response = response;
  }
}

function getFetchAPI() {
  if (typeof window === 'undefined') {
    return global?.fetch;
  }

  return window?.fetch?.bind?.(window);
}

export function transformQuery() {
  return {
    async transformRequest(widget, request, response) {
      let newRequest = { ...request };
      let { baseUrl = '', path = '/' } = request;

      if (!request.url) {
        newRequest.url = `${
          baseUrl.endsWith('/')
            ? baseUrl.substring(0, baseUrl.length - 1)
            : baseUrl
        }/${path.startsWith('/') ? path.substring(1) : path}`;
      } else {
        newRequest.url = request.url;
      }

      const queryString = Object.keys(request.query)
        .map((key) =>
          [key, request.query[key]].map(encodeURIComponent).join('='),
        )
        .join('&');
      const hasQuestionMark = newRequest.url.indexOf('?') !== -1;

      if (hasQuestionMark) {
        newRequest.url += queryString ? `&${queryString}` : '';
      } else {
        newRequest.url += queryString ? `?${queryString}` : '';
      }

      return [newRequest, response];
    },
  };
}

export function transformHeaders() {
  return {
    async transformRequest(widget, request, response) {
      return [
        { ...request, headers: new Headers(request.headers ?? {}) },
        response,
      ];
    },
  };
}

export function transformBody() {
  return {
    async transformResponse(widget, request, response) {
      if (response.status !== 204 && typeof response.json === 'function') {
        const contentType = response.headers.get('content-type');
        let body = null;

        if (contentType && contentType.includes(CONTENT_TYPE_JSON)) {
          try {
            body = await response.json();
          } catch (error) {
            if (response.ok || error?.name !== 'SyntaxError') throw error;
            const failedResponse = copyResponse(response);
            failedResponse.body = null;
            throw new HttpError(request, failedResponse, error);
          }
        } else {
          body = await response.text();
        }

        let newResponse = copyResponse(response);
        newResponse.body = body;

        return [request, newResponse];
      }

      return [request, response];
    },
    async transformRequest(widget, request, response) {
      const { body, method } = request;
      const newHeaders = new Headers(request.headers ?? {});
      const isBodyMethod = !['GET', 'HEAD'].includes(method);

      if (body && isBodyMethod) {
        if (isJsonSerializable(body) && !newHeaders.has(CONTENT_TYPE_HEADER)) {
          newHeaders.set(CONTENT_TYPE_HEADER, CONTENT_TYPE_JSON);
        }

        if (
          isJsonSerializable(body) &&
          newHeaders.get(CONTENT_TYPE_HEADER) === CONTENT_TYPE_JSON
        ) {
          return [
            { ...request, headers: newHeaders, body: JSON.stringify(body) },
            response,
          ];
        }
      }

      return [{ ...request, headers: newHeaders }, response];
    },
  };
}

export function transformTimeout() {
  return {
    async transformRequest(widget, request, response) {
      const { timeout, signal: caller } = request;
      if (timeout === undefined || caller?.aborted) return [request, response];

      const controller = new widget.$dependencies.AbortController();
      let signal = controller.signal;
      if (caller && typeof AbortSignal.any === 'function') {
        signal = AbortSignal.any([caller, signal]);
      } else if (caller) {
        const forward = () => controller.abort(caller.reason);
        caller.addEventListener('abort', forward, { once: true });
        request.onSettled.unshift(() =>
          caller.removeEventListener('abort', forward),
        );
      }

      const timeoutTimer = setTimeout(() => {
        const reason = new Error('Request timed out');
        reason.name = 'TimeoutError';
        controller.abort(reason);
      }, timeout);
      request.onSettled.unshift(() => clearTimeout(timeoutTimer));
      return [{ ...request, signal, timeoutTimer }, response];
    },
  };
}

export function copyResponse(response) {
  const {
    body,
    headers,
    ok,
    redirected,
    status,
    statusText,
    trailers,
    type,
    url,
    useFinalURL,
  } = response;

  return {
    body: assign({}, body),
    headers,
    ok,
    redirected,
    status,
    statusText,
    trailers,
    type,
    url,
    useFinalURL,
  };
}

const PROTECTED_FIELDS = ['__proto__', 'prototype', 'constructor'];
function assign(target, source = {}, parentField = null) {
  for (const field of Object.keys(source)) {
    if (PROTECTED_FIELDS.includes(field)) {
      return;
    }

    const value = source[field];
    const fieldPath = parentField ? parentField + '.' + field : field;

    if (value instanceof Array) {
      target[field] = value.slice();
    } else if (
      value instanceof Object &&
      !(value instanceof Function) &&
      !(value instanceof RegExp)
    ) {
      if (!(target[field] instanceof Object)) {
        target[field] = {};
      }

      assign(target[field], value, fieldPath);
    } else {
      target[field] = value;
    }
  }
  return target;
}
