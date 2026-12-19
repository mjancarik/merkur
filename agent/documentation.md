# Merkur documentation style guide

## Write for the developer's next action

- Start with the outcome and when to use it. State prerequisites, give the
  smallest working example, then show how to verify the result. Put optional
  configuration and troubleshooting after the working path.
- Use short, direct sentences, sentence-case headings and descriptive links.
  Keep package names, API identifiers and command flags exact. Use fenced code
  blocks with a language and filenames when several files work together.
- Explain what belongs to the widget, renderer and host. Distinguish SSR,
  hydration and client-only mounting. Merkur supports SSR by default; the
  custom-element integration is **client-side only**. Do not imply every
  renderer or plugin runs in every environment.
- Preserve published URLs, heading anchors and asset paths. Use Docusaurus
  headings for linked sections and check existing links before renaming them.
  Use tabs for equivalent renderer choices, not consecutive steps.

## Teach with real examples

- Verify examples against the relevant exported API, types and version. For
  example, use `const widget = await createMerkurWidget(definition)` before
  invoking widget methods. Never present a partial snippet as a runnable app.
- For plugins, explain installation, registration order, dependencies, common
  actions, configuration and SSR/browser limits. Link the detail page from the
  catalogue. Confirm starter defaults against the actual template.
- A widget walkthrough should show the definition, plugins, initial state,
  actions and lifecycle **before** view code. Show host registration, creation
  and mounting together; show unmount separately as cleanup.
- Reuse [live demo definitions](../website/static/demo) for displayed code.
  Keep business logic in widget actions. Label alternative views and simplified
  hosts explicitly. Follow the [website maintenance notes](../website/README.md)
  for the runtime, tabs and in-memory examples.

## Bright by Composition

Use the [homepage palette](../website/src/pages/index.module.css) and existing
[docs theme](../website/src/css/custom.css) as the source of truth. Prefer
existing variables over duplicating color values. Scope docs rules to
`.docs-wrapper` and use CSS Modules for page and component styles. Keep navbar
alignment and footer theming global across routes. Run the [layout regression
test](../website/README.md#shared-navigation-and-footer) after changing them.

- Keep the light cream background, dark ink typography and coral emphasis.
  Use sage, peach and blue to separate related concepts. Provide dark-theme
  equivalents, generous spacing, clear hierarchy and restrained borders.
- Use the approved [Precision Fold mark](../images/merkur-logo.svg). Keep
  shared and website copies synchronized. Preserve real starter screenshots;
  refresh frames and annotations without inventing UI.
- Preserve the information in a diagram, not just its labels. For example,
  keep **Host server**, **Widget server** and **Client / Browser** as distinct
  regions with directional arrows, ordered steps and example payloads.
  A numbered list alone loses where each operation runs. Keep lifecycle
  branches, return paths and server/client boundaries explicit.

## Website checklist

- Check desktop and narrow mobile layouts in both themes. Keep long code
  scrollable inside its block, not across the page. Check text contrast,
  visible focus, keyboard controls and meaningful image alternatives.
- Use semantic headings and native controls. Pair colors with labels or
  shapes. Explain complex diagrams in nearby text; hide decorative marks
  from assistive technology.
- Exercise changed examples and links. For interactive demos, verify state
  independence, loading and error states, tab switching, cleanup and return
  navigation. For copyable integrations, run the displayed code separately
  from the live demo when possible. Report any untested path.
