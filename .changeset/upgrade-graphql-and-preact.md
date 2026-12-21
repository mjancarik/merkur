---
"@merkur/plugin-graphql-client": major
"@merkur/preact": major
"@merkur/create-widget": minor
---

Upgrade the GraphQL client to GraphQL 17 and the Preact adapter and starter to Preact 11.

- **What** Align the monorepo and workspace dependencies on GraphQL 17 and Preact 11, including the Preact starter and its server renderer.
- **Why** Keep the plugin and renderer current without loading different major versions in the same widget.
- **How** Use Node.js 24 for GraphQL widgets and update any direct GraphQL dependencies to version 17. Update Preact and the Merkur adapter together, then rebuild both the server and client bundles.
