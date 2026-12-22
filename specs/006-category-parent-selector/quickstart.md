# Category Parent Selector Validation Guide

**Status**: Validation plan only. No tests or runtime commands were executed during PLAN.

## Preconditions

- Exact approved Commerce revision and matching generated plugin build installed in an Owner-controlled disposable Strapi 5.67.0 host.
- Synthetic categories only; no ABS, DEV or PROD environment.
- Owner runtime validation occurs only after Architect static approval and successful required Codex unit/source verification for the exact revision.

## Codex IMPLEMENT — isolated unit checks only

Prepare focused unit coverage for the pure selector option transformation (path construction, search labels, root handling, self/descendant exclusion) and reuse existing hierarchy tests for server validity and lifecycle rules. No live Strapi host, DB, container, HTTP service or UI is allowed in a unit test.

After implementation, the targeted isolated unit command is expected to be:

```sh
npm run unit:compile
node --test tests/unit/dist/tests/unit/category-parent-selector.test.js
```

Also assess whether the existing unit suite is sufficient for the unchanged server guard. Do not count unexecuted commands as passed. Source/type checks must be chosen by the Architect or project gate without invoking integration tests.

Existing relevant unit coverage (do not duplicate or weaken):

- `tests/unit/category-hierarchy.test.ts`: valid root/parent, missing parent, self/cycle rejection, draft/published graphs and publication ancestors.
- `tests/unit/category-tree-admin.test.ts`: complete-tree authorization, access denial and placement behavior.

## Owner VALIDATE — integration and UI checks (not for Codex to execute)

1. In a disposable Strapi 5.67.0 host, open a category draft and confirm the selector shows root-to-node paths, accepts search, and offers both draft and published categories visible to the current authorized user.
2. Confirm the current category and every descendant are absent from options. Attempt forged/stale self/descendant values through the normal Content Manager save boundary; confirm rejection and unchanged hierarchy.
3. Create a root category; set a parent; change parent; clear parent. Save each through native Save and verify the resulting placement in Content Manager and Category Tree.
4. Save a draft under an unpublished parent; confirm draft save succeeds and Publish is blocked until every ancestor is published.
5. Verify Content Manager field/record permissions and the existing all-or-nothing Category Tree read boundary; unauthorized or incomplete tree reads show a safe unavailable state without leaking names/IDs. With an existing non-null parent, exercise loading, denied/failed reads and an unresolved current parent; verify selection and clearing are disabled, no fallback value is written, and an otherwise permitted unrelated save preserves the parent. Verify explicit clearing on an available selector alone writes null.
6. Confirm category data, product/category relations, definitions, public API responses and existing Category Tree operations remain unchanged apart from the chosen parent placement.
7. Upgrade a disposable host with existing categories and verify schema synchronization preserves all parent values and existing records. No migration or backfill is expected by this proposal.

Owner supplies actual runtime output and environment/revision identity to Architect. These checks are pending, not passed.
