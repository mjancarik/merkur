---
"@merkur/plugin-http-client": patch
---

Preserve HTTP status when an error response contains malformed JSON.

- **What** The HTTP client keeps the original parsing failure in `error.cause.parseError`, sets `error.response.body` to `null`, and runs `transformError`.
- **Why** Callers can still handle the HTTP status, and requests waiting for the same cached result reject instead of hanging.
- **How** Nothing.
