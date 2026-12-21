---
"@merkur/tools": major
---

Update the shared tooling while retaining ESLint 8.57.0.

- **What** Upgrade the shared Jest, Babel, and formatting dependencies and align them with the monorepo. The ESLint version and configuration format are unchanged.
- **Why** Keep the test and build tooling current without requiring existing widgets to migrate their lint configuration.
- **How** Reinstall dependencies after updating `@merkur/tools`. Use Jest 30 matcher names in custom tests and align any project-local Jest transformers or environments with Jest 30.
