---
"@merkur/create-widget": patch
---

Use Preact 10 in newly generated Preact widgets.

- **What** Declare `preact` as a direct runtime dependency of the Preact widget template.
- **Why** Prevent Testing Library from resolving ESM-only Preact 11 in CommonJS Jest tests.
- **How** Nothing.
