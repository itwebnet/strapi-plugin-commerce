# Category Hierarchy Research

**Scope**: PLAN research for Feature 005 on the approved baseline; read-only
inspection. No tests, builds, dependency installation, host, database or container
were run. Owner-approved architecture decisions are recorded as constraints.

## R1 — Parent identity and Draft & Publish

**Decision**: Store the logical parent documentId as a nullable scalar on every
native Category draft/published snapshot. Do not model parenthood as a native
self-relation.

**Rationale**: The approved Strapi 5.67.0 source investigation identified that
self-referential relation synchronization can derive incoming links from the
state of the document being copied, and that unpublishing removes the physical
published row and its relations. Those semantics do not demonstrate independent
publication of a hierarchy. A scalar on the snapshot makes parent and ordering
state explicit per logical Category version. Project reads can resolve the logical
chain and enforce effective visibility without rebuilding relations.

**Alternatives considered**: Native self-relation (rejected by approved
architecture due to lifecycle coupling); separate tree table, closure table,
materialized path, duplicate relation or custom lifecycle (rejected as additional
state and synchronization beyond the direct requirement).

**Evidence**:

- [Strapi self-referential relation synchronization, v5.67.0](https://github.com/strapi/strapi/blob/v5.67.0/packages/core/core/src/services/document-service/utils/self-referential-relations.ts)
- [Strapi Document Service repository, v5.67.0](https://github.com/strapi/strapi/blob/v5.67.0/packages/core/core/src/services/document-service/repository.ts)
- [Strapi relation API](https://docs.strapi.io/cms/api/rest/relations)
- Current Category schema is `server/src/content-types/category/schema.ts`; current
  logical category and publication validation is in
  `server/src/services/category-service.ts` and
  `server/src/services/catalog-mutation.ts`.

**Limits**: Static source semantics do not prove full host behavior for all
Content Manager operations, concurrent actions, clone, discard or bulk actions.
Those remain Owner-run acceptance checks against the exact implemented Strapi
host. No direct writes into published snapshots are allowed.

## R2 — Existing mutation and integrity boundary

**Decision**: Extend existing category validation, catalog mutation and integrity
services; keep all supported write paths within the existing transaction lock and
full-operation savepoint.

**Rationale**: Features 001–004 already established `catalog-mutation.ts`,
`catalog-integrity.ts`, `catalog-transaction.ts`, `category-service.ts`, and
Document Service middleware to guard supported native mutations. The current
transaction module defines a shared/exclusive advisory lock and savepoint wrapper.
Reusing those boundaries preserves validation and atomicity contracts while
avoiding a parallel hierarchy write mechanism.

**Alternatives considered**: Direct route/controller database updates (rejected;
would bypass native D&P and existing mutation boundary); a separate hierarchy
service or persistence layer (rejected as redundant); unguarded native relation
updates (not applicable because parent is a scalar and the existing boundary
still owns writes).

**Evidence**: `server/src/services/catalog-mutation.ts`,
`server/src/services/catalog-integrity.ts`,
`server/src/services/catalog-transaction.ts`, and
`server/src/services/category-service.ts`; approved patterns in
`specs/001-commerce-catalog/plan.md`,
`specs/002-configurable-attribute-editor/plan.md`,
`specs/003-product-collections/plan.md`, and
`specs/004-catalog-media/plan.md`.

**Limits**: Existing source supports the reuse proposal, not the correctness of
new hierarchy-specific validation. Unit coverage and Owner's native lifecycle and
transaction acceptance remain required in later stages.

## R3 — Admin tree component

**Decision**: Use the Owner-approved controlled `@minoru/react-dnd-treeview`
3.5.4 with manual ordering in the embedded Strapi Admin page.

**Rationale**: It directly supplies controlled tree state and drag/drop for the
specified administration workflow, avoiding a bespoke tree interaction engine.
The requested package version and MIT license are approved inputs.

**Alternatives considered**: A custom tree/drag-drop implementation (rejected as
unnecessary interaction code); Strapi menu/navigation plugins (rejected because
they are not the Category persistence model); a separate frontend (rejected as
out of scope).

**Evidence**:

- [Version 3.5.4 source](https://github.com/minop1205/react-dnd-treeview/tree/v3.5.4)
- [Version 3.5.4 release](https://github.com/minop1205/react-dnd-treeview/releases/tag/v3.5.4)
- [Project documentation](https://minop1205.github.io/react-dnd-treeview/)
- `package.json` declares exact version `3.5.4`; `package-lock.json` resolves
  that version with its registry tarball and integrity. The locked package
  metadata declares MIT and peers `react: 18.x || 19.x`,
  `react-dom: 18.x || 19.x`, and `react-dnd: 15.x || 16.x`. The lock resolves
  Strapi's `react-dnd` peer to `16.0.1`, which satisfies the declared range.
- Owner verified `npm install --package-lock-only --ignore-scripts --save-exact
  @minoru/react-dnd-treeview@3.5.4` with Node.js `22.23.4` and npm `10.9.9`;
  the command passed. Owner also verified `npm audit --package-lock-only
  --omit=dev` with zero vulnerabilities.

**Limits**: Manifest/lock metadata and peer-range compatibility are statically
verified, and Owner's lock-only command passed. This does not verify drag/drop
behavior, accessibility, Admin bundling, or runtime compatibility in the
supported Strapi host; these remain Owner VALIDATE checks. No unrelated audit
findings or dependencies were changed.

## R4 — Public API compatibility and ancestor visibility

**Decision**: Add three GET operations and reuse existing DTOs, error handling,
pagination and public projection. Resolve ancestor eligibility before pagination
for all existing and new public outputs.

**Rationale**: Feature 005 requires additive hierarchy capabilities while
preserving Features 001–004 response envelopes. The current public routes and
projection are centralized in `server/src/routes/catalog.ts`,
`server/src/controllers/catalog.ts`, and `server/src/services/public-catalog.ts`.
The existing canonical API contract is OpenAPI in Feature 001 and is extended for
media and collections in Features 003–004. Filtering first is necessary so
pagination totals and `hasMore` cannot reveal hidden descendants/products.

**Alternatives considered**: Changing existing DTOs to embed hierarchy (rejected
by compatibility requirements); separate tree storage or public service (rejected
as unnecessary); paginating globally then filtering (rejected because totals and
page contents would be incorrect and could disclose eligibility).

**Evidence**: `specs/001-commerce-catalog/contracts/openapi.yaml`,
`specs/003-product-collections/contracts/openapi.yaml`,
`specs/004-catalog-media/contracts/media.md`,
`server/src/routes/catalog.ts`, `server/src/controllers/catalog.ts`, and
`server/src/services/public-catalog.ts`.

**Limits**: Existing projection supports current category/product/collection
reads, but hierarchy chain evaluation, tree ordering, detail children and filtered
pagination need new isolated unit cases and Owner HTTP acceptance. Static review
cannot establish runtime response or nondisclosure behavior.

## R5 — Native Admin authorization and partial visibility

**Decision**: Preserve native Strapi Admin authorization; check every affected
record/action/field on the server and apply native conditions and output
sanitization. Reject ordering/moves if the visible set is insufficient to safely
preserve hidden sibling state.

**Rationale**: Existing features use Strapi Admin permissions and sanitize public
and admin output instead of introducing a project role system. A tree view can
show a partial set under record conditions; treating that set as the whole sibling
list could reorder or disclose records. Authorization therefore belongs at each
server operation, not only in the UI.

**Alternatives considered**: UI-only permission checks (rejected because callers
can bypass UI); a custom role/ACL system (rejected as duplicate infrastructure);
returning unsanitized complete trees (rejected because it could expose protected
identities and fields).

**Evidence**: `server/src/services/catalog-mutation.ts` existing Admin ability
creation/sanitization boundary and Feature 002/003 admin contracts. Owner-approved
Feature 005 security decisions define per-record and per-field checks.

**Design consequence**: Sibling ordering can modify several Category draft
snapshots. An admin tree command must therefore compute its affected set on the
server, authorize each record/field and execute guarded Document Service updates
under one outer catalog lock/transaction. The bounded command is specified in
[contracts/administration.md](contracts/administration.md); publishing those
changed categories remains explicit and independent.

**Limits**: Exact native record-condition behavior with the future internal tree
operation is not implemented or runtime tested. Owner RBAC/non-disclosure
acceptance is required.

## R6 — Validation and delivery boundary

**Decision**: PLAN creates documents only. Later implementation separates Codex
unit/source checks from Owner dynamic checks; keep Release Gate #4 open.

**Rationale**: The global agreement and project Constitution place runtime,
integration, non-unit contract and E2E validation with Owner after Architect
static approval and exact-revision unit/source verification. Existing plans use
this responsibility split. Feature 005 requires real Strapi lifecycle,
PostgreSQL, Admin and RBAC evidence that static inspection cannot provide.

**Alternatives considered**: Running a DEV host or integration suite during PLAN
(prohibited by the request and validation boundary); treating research as runtime
proof (invalid); claiming the release gate closed by this plan (not authorized).

**Evidence**: `.specify/memory/constitution.md`, supplied Feature 005 execution
limits and `specs/001-commerce-catalog/plan.md` through
`specs/004-catalog-media/plan.md`.

**Limits**: No tests or runtime actions were run. The acceptance guide identifies
only scenarios for later preparation/execution and does not constitute validation.
