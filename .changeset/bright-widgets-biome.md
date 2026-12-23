---
"@merkur/create-widget": minor
"@merkur/tools": minor
---

Use Biome by default in newly generated widgets.

- **What** The widget generator adds `biome.json` and Biome lint scripts. `@merkur/tools` publishes a shared Biome config and retains its existing ESLint config and dependencies.
- **Why** New widgets can check JavaScript, TypeScript, and Svelte with a single tool without forcing existing widgets to migrate.
- **How** Run `npm run lint` or `npm run lint:fix` in a newly generated widget. Existing widgets using ESLint can keep their current setup.
