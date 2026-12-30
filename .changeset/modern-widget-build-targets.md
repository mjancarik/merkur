---
"@merkur/cli": major
"@merkur/create-widget": major
"@merkur/core": major
"@merkur/esmj-dom": major
"@merkur/integration": major
"@merkur/integration-custom-element": major
"@merkur/integration-react": major
"@merkur/plugin-component": major
"@merkur/plugin-css-scrambler": major
"@merkur/plugin-error": major
"@merkur/plugin-event-emitter": major
"@merkur/plugin-graphql-client": major
"@merkur/plugin-http-cache": major
"@merkur/plugin-http-client": major
"@merkur/plugin-router": major
"@merkur/plugin-select-preact": major
"@merkur/plugin-session-storage": major
"@merkur/plugin-validation": major
"@merkur/preact": major
"@merkur/svelte": major
"@merkur/tool-storybook": major
"@merkur/uhtml": major
---

Update widget build defaults and the standard library syntax target.

- **What** Production widget builds default to ES15 and ES11, with Node 24 as the server target and minimum runtime. Standard npm library entries target ES2024; existing ES9 exports still work but are deprecated and will be removed in the next version.
- **Why** Recent browsers can load modern bundles while hosts and widgets that need older syntax can still select compatible output.
- **How** Run tooling and server bundles on Node 24 or 26. For older browsers, transpile npm library dependencies in the host build and opt into ES13 or ES9 widget builds with `--runTasks`.
