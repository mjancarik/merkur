# Workflow for every task

## Before editing

1. Identify the requested outcome and how to verify it. Check the relevant
   working-tree status and preserve existing edits. Ask before overwriting
   conflicting work or changing the agreed scope.
2. Locate the owner, callers, tests and documentation for the behavior. Prefer
   existing helpers and conventions. Keep changes focused on the owning package
   and directly affected consumers.
3. Read the [verification rules](verification.md) before running project
   commands. Do not commit, push, publish or deploy unless requested.

## Bug fixes: test first

1. Before editing production code, write a focused regression test for the
   expected behavior. Run it against the unfixed implementation.
2. Confirm it fails because of the reported bug. A setup error or an empty
   test selection is not a reproduction. If blocked, report the gap before
   proceeding with a fix.
3. Fix the cause, then rerun the same test without weakening its assertions.
   Keep the regression test and report both the failing and passing results.

## Documentation check after every task

Do this without waiting for a separate request. Before handing off, compare the
actual result with what users and contributors are told. **Update affected
documentation in the same change**, following the [style guide](documentation.md).
Check the relevant rows, not every file in the repository.

| What changed | What to check and update |
| --- | --- |
| Public API, options, defaults, errors or types | Relevant `website/docs` reference, examples and affected README guidance |
| Plugin behavior, dependencies or availability | Plugin page, `website/docs/plugins.md` and `website/src/components/PluginCatalogue` |
| CLI, templates or renderers | Getting started, CLI/config guides, scaffold instructions and commands |
| Integration, SSR or lifecycle | Integration guide, diagrams, adapter examples and demo explanations |
| Website UI or branding | Screenshots, shared assets, links, demo source and `website/README.md` |
| Tooling or contributor process | Root README and affected `agent/` guides; keep `AGENTS.md` a router |

For example, a new plugin option needs its default, a usage example and any
browser/SSR limits documented. A private rename that changes no instructions,
examples or observable behavior needs no documentation edit.

## Finish

- Verify the changed behavior and documentation using the applicable
  [checks](verification.md). A changeset does not replace updated guides.
- Report the result, checks run and remaining limits. Mention the documentation
  updated or briefly explain why none was needed. If a task is read-only, report
  any documentation gap instead of editing files. Never add filler, timestamps
  or task logs just to record the check.
