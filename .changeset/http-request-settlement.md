---
"@merkur/plugin-http-client": minor
---

Combine caller cancellation with HTTP timeouts and add request settlement callbacks.

- **What** The HTTP client preserves the first cancellation reason in `error.abortReason` and runs `request.onSettled` callbacks with the request and response on success or failure.
- **Why** Callers can cancel a request without losing its timeout, and transformers can release resources even when fetching or reading the body fails.
- **How** Nothing.
