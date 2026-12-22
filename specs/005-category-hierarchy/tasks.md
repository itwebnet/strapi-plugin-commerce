---
description: "Implementation and validation tasks for Category Hierarchy"
---

# Tasks: Category Hierarchy

**Input**: Approved design documents in `specs/005-category-hierarchy/` at
PLAN baseline `1892b57e61aa0257ba993de52bed5756aab363af`.

**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`,
`contracts/openapi.yaml`, `contracts/administration.md`, and `quickstart.md`.

**Execution boundary**: During a later authorized IMPLEMENT stage, Codex may run
only isolated unit tests and individually inspected static/source checks and
typecheck. Codex prepares non-unit acceptance but does not execute it. Owner runs
DEV, PostgreSQL, upgrade, Strapi lifecycle, Admin, RBAC, HTTP, integration and E2E
checks in VALIDATE only after Architect static review and exact-revision
unit/source verification. Keep Release Gate #4 open. No task authorizes changing
ABS, release or deployment.

**Organization**: Tasks follow the three specification user stories. Unit-test
implementation tasks precede their production changes. No tests or runtime checks
are executed in TASKS.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Independent task touching separate files after its dependencies finish.
- **[Story]**: Feature specification user story label.
- Each task names exact files, dependencies, expected result and completion check.

## Phase 1: Setup

**Purpose**: Record the approved Admin tree dependency and verified lock metadata.

- [X] T001 Add exact `@minoru/react-dnd-treeview` version `3.5.4` to `package.json` and `package-lock.json`; preserve the current Node/Strapi peer requirements, record MIT/license and peer-resolution evidence in `specs/005-category-hierarchy/research.md`, and complete only when the lock resolves the exact package without raising minimum host requirements. Verified from the delivered lock: MIT; React/React DOM 18 or 19; react-dnd 15 or 16; the project resolves react-dnd 16.0.1. Owner's Node 22.23.4/npm 10.9.9 lock-only command passed.

## Phase 2: Foundational

**Purpose**: Establish the native Category snapshot fields and legacy ordering
semantics that the Admin and public stories share.

- [X] T002 [P] Add nullable logical `parentDocumentId` and integer `sortOrder` to `server/src/content-types/category/schema.ts`; implement `Category.parentDocumentId` and `Category.sortOrder` exactly as constrained in `specs/005-category-hierarchy/data-model.md#category--plugincommercecategory`, with no native self-relation or new table, and complete when the schema statically retains existing Category relations and declares both fields; actual Content Manager exposure and install/upgrade retention remain Owner VALIDATE checks.
- [X] T003 Define legacy missing-rank ordering as zero followed by `documentId` and append semantics for new/moved items in the shared hierarchy ordering helper in `server/src/services/category-service.ts`; depend on T002 and complete when ordering is deterministic without a legacy data backfill or public DTO change.

**Checkpoint**: Existing Category is extended in place and deterministic legacy
root order is defined; no independent hierarchy persistence exists.

## Phase 3: User Story 1 — Organize categories into a hierarchy (Priority: P1)

**Goal**: Administrators can create, nest, move and order categories safely in
the embedded tree, with native explicit lifecycle and permissions.

**Independent Test**: On a guarded Owner host, create roots and descendants,
reorder siblings, move a subtree, reject cycles and protected changes, and verify
saved draft structure plus unchanged published placement until explicit Publish.

### Isolated unit tests — Codex prepares and executes during IMPLEMENT

- [X] T004 [P] [US1] Add isolated hierarchy validation/order cases in `tests/unit/category-hierarchy.test.ts` for existing roots, missing parents, direct/transitive cycles, subtree moves, deterministic ties, destination append, same-parent reorder, and delete blockers; complete when each invariant in `specs/005-category-hierarchy/data-model.md#invariants` has a focused synthetic test without live services. Verified in the focused `category-hierarchy.test.ts` run (8 passed).
- [X] T005 [US1] Add isolated snapshot lifecycle cases in `tests/unit/category-hierarchy.test.ts` for independent draft/published graphs, publish ancestor requirements, draft move isolation, and effective descendant visibility after parent unpublish/republish; add isolated Admin placement authorization/rollback orchestration cases in `tests/unit/category-tree-admin.test.ts` for full/partial sibling visibility, per-record/field denial, stale placement and atomic failure using mocks only; depend on T004 and complete when synthetic assertions cover these server invariants without running native Strapi, PostgreSQL or other live services. Verified in the focused 22-test run; Admin runtime RBAC and transaction behavior remains Owner VALIDATE.

### Implementation

- [X] T006 [US1] Implement parent existence, logical identity normalization, draft/published cycle checks, publish-chain validation, delete blockers and safe error references in `server/src/services/category-service.ts` and `server/src/services/catalog-integrity.ts`; depend on T002–T005 and complete when every category write candidate can be rejected without a partial mutation and only children/products/definitions block deletion.
- [X] T007 [US1] Integrate hierarchy validation into the existing guarded Category create/update/clone/discard/publish/unpublish/delete and supported bulk paths in `server/src/services/catalog-mutation.ts`; depend on T006 and complete when all paths retain the existing exclusive lock/full-operation savepoint, never write published snapshots directly, and preserve Product.category, Variant.product and AttributeDefinition rules.
- [X] T008 [US1] Add the authenticated Admin tree GET and atomic placement PUT routes declared in `specs/005-category-hierarchy/contracts/administration.md` to `server/src/routes/category-tree-admin.ts` and register them from `server/src/index.ts`; depend on T007 and complete when both routes require native Admin authentication and expose no public content-api route.
- [X] T009 [US1] Implement full readable-tree retrieval and single placement/reorder handling in `server/src/controllers/category-tree-admin.ts` and `server/src/services/category-tree-admin.ts`; depend on T008 and complete when the server derives complete source/destination siblings, checks native action/record/field permissions and conditions for every changed row, calls guarded Document Service writes inside the existing lock/savepoint, and rolls back all ranks and parent changes on any denial or stale target; use the isolated Admin unit cases introduced in T005 as regression proof, leaving native RBAC/transaction behavior for Owner VALIDATE.
- [X] T010 [US1] Implement the controlled tree editor in `admin/src/pages/category-tree/index.tsx`, tree nodes in `admin/src/components/category-tree.tsx`, and Category list action injection in `admin/src/index.ts` (Owner-approved VALIDATE correction: native Strapi modal, no separate sidebar entry); depend on T009 and complete when `@minoru/react-dnd-treeview` 3.5.4 displays levels/status, expands/collapses, supports subtree drag/drop, submits only placement intent, links to native Category editing, refreshes authoritative state after success and preserves saved UI state after a safe error.
- [X] T011 [US1] Prepare Owner-run Admin acceptance cases in `tests/integration/category-hierarchy.acceptance.md` for full/partial visibility, same-parent ordering, root movement, cross-parent append, stale targets, hidden sibling denial, failure rollback, native CRUD/clone/discard/bulk coverage, and explicit per-Category publication; depend on T008–T010 and complete when every case cites its guarded host setup and expected state without being executed by Codex.

**Checkpoint**: The Admin can safely change only draft placement/order; native
Content Manager remains the content and lifecycle editor.

## Phase 4: User Story 2 — Build category pages from public catalog data (Priority: P1)

**Goal**: Consumers can retrieve the full public tree, one category with immediate
children, and paginated direct category products under complete ancestor checks.

**Independent Test**: On an Owner host, call all three documented GET operations
with nested public/private synthetic categories and products; verify tree order,
immediate children, direct-product pagination, generic unavailable errors, and no
leaks through existing Product or Collection reads.

### Isolated unit tests — Codex prepares and executes during IMPLEMENT

- [X] T012 [P] [US2] Add isolated public hierarchy/tree and detail projection cases in `tests/unit/public-catalog.test.ts` for nested ordering, immediate children, generic unavailable categories, draft exclusion, and unchanged Category/Product DTO allowlists; complete when expected shapes match `specs/005-category-hierarchy/contracts/openapi.yaml`.
- [X] T013 [US2] Add isolated ancestor-chain and pagination cases in `tests/unit/public-catalog.test.ts` for Product and Collection reads, direct category products, filtering before offset/hasMore, hidden/missing ancestors, and lock failure; depend on T012 and complete when ineligible descendants do not affect page contents or pagination metadata.

### Implementation and public contract

- [X] T014 [US2] Implement published-tree assembly, single-category/immediate-child projection, published ancestor-chain eligibility, and paginated directly assigned products in `server/src/services/public-catalog.ts`; depend on T003, T006 and T012–T013, and complete when one existing shared read lock covers each coherent result and filtering precedes pagination.
- [X] T015 [US2] Add GET `/catalog/categories/tree`, `/catalog/categories/:documentId`, and `/catalog/categories/:documentId/products` to `server/src/routes/catalog.ts` and handlers/query/error handling to `server/src/controllers/catalog.ts`; depend on T014 and complete when the routes use the approved envelopes, existing pagination parser, generic hidden/unknown behavior, and add no write capability.
- [X] T016 [US2] Enforce ancestor eligibility in all existing Category, Product, and Collection public operations in `server/src/services/public-catalog.ts`; depend on T014 and complete when an unpublished, missing or ineligible ancestor hides every descendant/product before any public pagination calculation without changing existing DTO fields.
- [X] T017 [P] [US2] Verify and, only if implementation differs, update the three **already defined** route schemas and exact response/error/query contracts in `specs/005-category-hierarchy/contracts/openapi.yaml`; depend on T015 and complete when all operations match implemented envelopes and reuse Feature 001 Category, Product, Page and Error schemas without duplicating endpoints or changing the approved contract unnecessarily. Static comparison found the approved schemas already match; no contract edit was required.
- [X] T018 [US2] Prepare Owner-run HTTP acceptance cases in `tests/integration/category-hierarchy.acceptance.md` for tree/detail/products, mixed eligibility pagination, malformed/repeated parameters, generic unknown-vs-hidden behavior, and existing Product/Collection ancestor visibility; depend on T015–T017 and complete when exact requests and expected responses are documented without executing them.

**Checkpoint**: New public reads work additively and all existing public reads
apply the same full ancestor visibility rule before pagination.

## Phase 5: User Story 3 — Preserve existing catalog behavior (Priority: P2)

**Goal**: Flat categories and Features 001–004 data, lifecycle and public
contracts remain compatible as hierarchy becomes available.

**Independent Test**: On a disposable Owner host, compare synthetic retained data
and existing routes before/after installation, then exercise a hierarchy change
and confirm category attributes/media, product ownership, definitions, commerce
data and old response schemas remain intact.

### Isolated unit tests — Codex prepares and executes during IMPLEMENT

- [X] T019 [P] [US3] Add legacy-root and DTO compatibility regressions in `tests/unit/category-hierarchy.test.ts` and `tests/unit/public-catalog.test.ts` for absent parent/rank fields, deterministic roots, existing Product.category ownership, and unchanged old DTO shapes; complete when synthetic legacy fixtures remain valid without backfill.

### Implementation and Owner acceptance preparation

- [X] T020 [US3] Preserve existing Category/Product/Variant/AttributeDefinition schemas and relation rules while integrating new fields and routes in `server/src/content-types/category/schema.ts`, `server/src/services/catalog-mutation.ts`, and `server/src/services/public-catalog.ts`; depend on T002, T007 and T016, and complete when all Feature 001–004 fields, relations, validation rules and response **shapes** remain compatible; the only intended behavior change to existing public read results is exclusion of categories/products under ineligible ancestors as required by FR-011 and FR-019.
- [X] T021 [US3] Prepare guarded install/upgrade and retained-data acceptance in `tests/integration/category-hierarchy-upgrade.acceptance.md`; depend on T020 and complete when the Owner procedure captures pre/post categories, products, definitions, media, lifecycle and public contract state and records exact revision, with no Codex runtime execution.
- [X] T022 [US3] Update public catalog documentation with the additive tree, category detail and direct-product routes in `README.md`; depend on T017 and complete when documented examples and compatibility notes match OpenAPI and preserve existing response formats.

## Phase 6: Polish and cross-cutting handoff

**Purpose**: Prepare full validation evidence and ensure task coverage without
executing prohibited checks.

- [X] T023 Review the complete Feature 005 diff against `specs/005-category-hierarchy/spec.md`, `plan.md`, `data-model.md`, both contracts and `quickstart.md`; depend on T011, T018, T021 and T022, and complete when every FR/SC and Owner validation scenario maps to implementation or a prepared acceptance task, with no task marked complete absent actual work/evidence. Full diff and task-to-artifact mapping reviewed; dynamic acceptance remains explicitly pending.
- [X] T024 Record Codex-only isolated unit/source/typecheck commands and Owner-only dynamic commands in `specs/005-category-hierarchy/quickstart.md`; depend on T023 and complete when commands are individually guarded, check ownership is explicit, actual results are reserved for later stages, and Release Gate #4 remains open.

## Dependencies and execution order

### Phase dependencies

- Setup T001 precedes Admin UI implementation and any dependency-consuming source.
- Foundational T002–T003 precede hierarchy validation and public ordering.
- US1 T004–T011 establishes safe draft hierarchy management.
- US2 T012–T018 depends on US1's hierarchy model and validation; its public
  service and API complete the consumer path.
- US3 T019–T022 depends on shared schema/mutation/read changes and checks retained
  compatibility; it introduces no parallel data model.
- Polish T023–T024 depends on all story work and prepared Owner acceptance.

### User story dependencies

- **US1 (P1)**: Starts after T001–T003; MVP for valid Admin organization.
- **US2 (P1)**: Starts after T002–T003 and hierarchy invariants T006; requires
  those data rules, but public unit cases can be prepared in parallel with US1.
- **US3 (P2)**: Starts after shared schema and mutation work; validates additive
  compatibility across US1 and US2.

### Parallel opportunities

- T004 can run alongside T002/T003 after shared test assumptions are agreed;
  T005 follows T004.
- T012/T013 unit work can run independently from Admin UI files after T002/T003;
  API implementation T014–T016 remains sequential through shared service changes.
- T017 contract work can proceed after route shape T015 is fixed; README T022
  follows the contract.
- US1 and US2 implementation cannot fully integrate independently because both
  change category validation/read semantics. Keep same-file tasks sequential.

## Parallel examples

```text
After T002–T003:
  T004: isolated hierarchy validation tests in tests/unit/category-hierarchy.test.ts
  T012: isolated public projection tests in tests/unit/public-catalog.test.ts

After T015 establishes route envelopes:
  T017: OpenAPI contract in specs/005-category-hierarchy/contracts/openapi.yaml
  T018: Owner HTTP acceptance preparation in tests/integration/category-hierarchy.acceptance.md
```

## Implementation strategy

### MVP first — User Story 1

Complete T001–T011: add the existing Category snapshot fields and validators,
guard every supported native lifecycle path, then deliver the atomic Admin
placement endpoint and controlled Category Tree. Do not start Owner dynamic
acceptance until independent Architect review and exact-revision unit/source
verification permit the Owner VALIDATE stage.

### Incremental delivery

1. Finish US1 and its isolated unit/source checks.
2. Add US2 public API and ancestor visibility, then prepare Owner HTTP checks.
3. Complete US3 upgrade and contract preservation preparation.
4. Finish cross-cutting review and hand off; do not execute Owner dynamic checks
   or proceed to release/deployment from this task list.
