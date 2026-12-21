---
description: "Implementation and validation tasks for Product Collections"
---

# Tasks: Product Collections

**Input**: Approved design documents in `specs/003-product-collections/`.

**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md`.

**Scope**: Implement Feature 003 only. Preserve Features 001–002, do not modify ABS, and keep Issue #4 open. The private membership snapshot and its bounded maintenance inside the existing lock/savepoint are approved design choices. Public membership must recover on Collection Publish without Product republishing; native Published-tab relation completeness is the approved limitation.

**Validation ownership**: Codex prepares and runs only isolated unit tests and permitted non-runtime source checks during IMPLEMENT. Codex prepares but does not execute Owner dynamic acceptance. Owner executes dynamic acceptance only after the required static review and exact-revision unit/source checks.

**Organization**: Tasks are grouped by approved user story. Unit-test preparation, feature implementation, and Owner dynamic-acceptance preparation are listed separately.

## Format: `[ID] [P?] [Story] Description`

- `[P]` marks tasks that can proceed in parallel in different files without depending on unfinished work.
- `[US1]` and `[US2]` map to the approved stories in `spec.md`.
- Every task names its target file or files.

## Phase 1: Setup

**Purpose**: The repository and Feature 003 Spec Kit structure already exist. No project initialization or dependency changes are required.

No tasks.

## Phase 2: Foundational

**Purpose**: Add the shared UID and guarded dispatch foundations required by both stories before implementing their feature paths.

- [X] T001 Register `plugin::commerce.collection` in `server/src/uids.ts` and the existing UID-driven optional GraphQL suppression path in `server/src/services/graphql.ts`.
- [X] T002 Extend explicit Collection classification in `server/src/services/catalog-mutation.ts` and `server/src/services/catalog-integrity.ts`; ensure Collection can never fall through existing Variant or AttributeDefinition dispatch branches.

**Checkpoint**: Shared UID registration and mutation/integrity dispatch are explicit; no public behavior is added yet.

## Phase 3: User Story 1 — Curate product collections (Priority: P1, MVP)

**Goal**: Administrators manage native draft/published Collections and select a Product's complete collection membership in the standard Content Manager, while existing product and commercial data remain intact.

**Independent test**: On a disposable Strapi host, create duplicate-name and empty Collections, select multiple Collections on one Product, Save and reopen, then exercise Product Publish/Discard and Collection Publish/Unpublish/Delete. Observe exact draft and public membership, unchanged Product/category/variant/commercial data, native permissions, and no need to republish a Product when a Collection becomes public again. The prepared procedure is in `specs/003-product-collections/quickstart.md` (V1–V3, V5–V6).

### Isolated unit tests — Codex prepares and executes in IMPLEMENT

- [X] T003 [P] [US1] Add focused Collection name and membership snapshot rule tests in `tests/unit/collection-service.test.ts`, covering nonblank names, duplicate-name allowance, canonical distinct sorted IDs, empty membership, legacy null/absent values, malformed snapshot rejection, and single-ID deletion cleanup.
- [X] T004 [US1] Add guarded mutation orchestration unit tests in `tests/unit/collection-lifecycle.test.ts` for Save, Publish, Discard, Clone, Collection lifecycle, caller snapshot stripping, both-state deletion cleanup, write ordering/write sets, and rollback propagation through the existing savepoint.

### Implementation

- [X] T005 [P] [US1] Add and register the native Draft & Publish Collection schema in `server/src/content-types/collection/schema.ts` and `server/src/content-types/index.ts`; use generated `documentId`, permit duplicate names, and define no inverse Product field. Follow [data-model.md](data-model.md#collection) for constrained `Collection.name` and its identity.
- [X] T006 [US1] Add the optional unidirectional Product `collections` relation and private nullable `collectionMembershipIds` JSON field in `server/src/content-types/product/schema.ts`. Follow [data-model.md](data-model.md#product-additions) for `Product.collections` and `Product.collectionMembershipIds` constraints and visibility.
- [X] T007 [US1] Implement Collection name validation, snapshot canonicalization/validation, and focused maintenance helpers in `server/src/services/collection-service.ts`; follow [data-model.md](data-model.md#collection) for `Collection.name` and [data-model.md](data-model.md#product-additions) for `Product.collectionMembershipIds`.
- [X] T008 [US1] Integrate Product create/update/clone snapshot stamping, Product Publish snapshot validation/copy verification, and Product Discard relation/snapshot restoration into the existing guarded operation in `server/src/services/catalog-mutation.ts`; use the active transaction and approved primitives from `contracts/membership.md`.
- [X] T009 [US1] Integrate Collection create/update/publish/unpublish/discard/clone/delete handling in `server/src/services/catalog-mutation.ts` and `server/src/services/collection-service.ts`; on delete remove only the Collection ID from draft and published Product snapshots and verify the preservation/write-set invariants in `contracts/membership.md`.
- [X] T010 [US1] Preserve native full-page relation editing and saved layouts through `server/src/content-types/collection/schema.ts` and `server/src/content-types/product/schema.ts`; keep `relationOpenMode: page` and do not add a custom selector or grant. `server/src/register.ts` needs no custom registration because the native relation and default view configuration are declared by the content-type schemas.

### Owner dynamic-acceptance preparation — Codex prepares; Owner runs later

- [X] T011 [US1] Adapt the guarded Owner host identity and upgrade-baseline checks for Feature 003 in `tests/integration/helpers/owner-host.ts`; retain existing guards, bind retained-data capture to the accepted Feature 002 artifact, capture Collection/join storage plus Product JSON, and preserve existing schema/row/relation capture. Keep native layout comparison as an explicit Owner observation, matching the existing Feature 002 procedure.
- [X] T012 [US1] Prepare fresh-install, native curation, publication-isolation, authorization/deletion, and focused PostgreSQL atomicity acceptance cases in `tests/integration/product-collections.acceptance.ts` and `tests/integration/product-collections.acceptance.md`; prepare the retained-data-upgrade case in `tests/integration/product-collections-upgrade.acceptance.ts` and `tests/integration/product-collections-upgrade.acceptance.md`. Cover quickstart V1–V3, V5–V6; reuse existing guarded harnesses and do not execute these cases as Codex.

**Checkpoint**: User Story 1 is ready for Owner dynamic acceptance after Architect static review and exact-revision Codex unit/source verification. Native Product Published-tab relation completeness is not an acceptance criterion; public membership restoration is.

## Phase 4: User Story 2 — Discover collections and their products (Priority: P2)

**Goal**: External applications list published Collections and retrieve paginated, Feature 001-eligible Products using the additive public collection API.

**Independent test**: On the Owner's guarded disposable host, list Collections and request a Collection detail across pages, including an empty Collection and a Collection containing the same Product as another Collection. Verify the exact OpenAPI envelope/order/errors and unchanged Product DTO, then compare existing category and Product routes. See quickstart V4.

### Isolated unit tests — Codex prepares and executes in IMPLEMENT

- [X] T013 [P] [US2] Add isolated public collection reader/controller unit tests in `tests/unit/public-collections.test.ts` for published snapshot membership, published Collection gating, Feature 001 eligibility/projection reuse, empty/hidden collections, strict query errors, filtering/order/hasMore before pagination, beyond-one-native-page behavior, lock failure, and private-field exclusion.
- [X] T014 [US2] Extend only affected existing public catalog regression assertions in `tests/unit/public-catalog.test.ts` to prove old category and Product DTO/eligibility behavior remains unchanged when collection reads are added.

### Implementation

- [X] T015 [US2] Add published Collection projection and paginated eligible Product assembly from the published private membership snapshot in `server/src/services/public-catalog.ts`; reuse the existing Feature 001 Product projection and apply eligibility, stable `documentId` order, and membership filtering before pagination.
- [X] T016 [US2] Add `GET /catalog/collections` and `GET /catalog/collections/:documentId` route registration in `server/src/routes/catalog.ts` and controller handlers in `server/src/controllers/catalog.ts`, using the approved OpenAPI response envelopes and shared read lock.
- [X] T017 [US2] Enforce strict `limit`/`offset` parsing, generic hidden/unknown collection errors, and unavailable handling for read-lock failure in `server/src/controllers/catalog.ts`, matching `specs/003-product-collections/contracts/openapi.yaml`.

### Owner dynamic-acceptance preparation — Codex prepares; Owner runs later

- [X] T018 [US2] Prepare public Collection list/detail acceptance cases in `tests/integration/product-collections.acceptance.ts` for quickstart V4, including page boundaries, empty/no-eligible results, hidden/unknown identity equivalence, invalid/repeated/unsupported parameters, private-field exclusion, deterministic order, and comparisons against existing category/Product routes.

**Checkpoint**: User Story 2 is ready for Owner public-contract acceptance after Architect static review and exact-revision Codex unit/source verification.

## Phase 5: Polish and cross-cutting review preparation

**Purpose**: Finish only approved cross-story consistency and prepare exact-revision handoff evidence.

- [X] T019 Review the complete Feature 003 implementation diff against `specs/003-product-collections/spec.md`, `plan.md`, `data-model.md`, `contracts/`, and `quickstart.md`; resolve only in-scope mismatches and confirm no ABS or Feature 001–002 contract changes.
- [X] T020 Record exact-source Codex unit/source results and pending Owner V1–V6 evidence in the Issue #5 checkpoint using the evidence fields in `specs/003-product-collections/quickstart.md`; leave Issue #4 open and do not claim dynamic checks passed.

## IMPLEMENT evidence

- Runtime: Node.js `22.23.4`; npm `10.9.9`.
- Executed: `npm run test:unit` (85 passed, 0 failed); `npm run typecheck` (passed); `npm run acceptance:compile` (passed; compile only); `git diff --check` (passed).
- Prepared, not executed: Owner acceptance V1–V6. No integration, E2E, Strapi, PostgreSQL, container, migration, SDK build, installation or deployment checks were run.
- Exact delivered source SHA and Issue #5 checkpoint: recorded after push in Issue #5. Issue #4 remains open.

## Dependencies and execution order

### Phase dependencies

- **Phase 1** has no setup tasks; the existing repository is initialized.
- **Phase 2** establishes shared registration/dispatch before either story.
- **User Story 1 (P1)** begins after Phase 2 and delivers native curation plus membership lifecycle.
- **User Story 2 (P2)** depends on the Product published snapshot and Collection model from US1; it follows US1 rather than proceeding independently.
- **Phase 5** follows both stories and records the exact implementation evidence.

### Task dependencies

- T001 precedes T002 and all story implementation. T005 adds the Collection type to `server/src/content-types/index.ts` after creating its schema file.
- T003 precedes Collection/snapshot helper implementation; T004 precedes lifecycle integration.
- T005 and T006 precede T007–T010. T007 precedes T008–T009; T008–T009 precede Owner lifecycle acceptance preparation T011–T012.
- T013 precedes public-reader/controller implementation T015–T016. T015 precedes T016. T014 is a compatibility guard and can proceed independently after Phase 2.
- T015–T017 precede public acceptance preparation T018. T012 precedes T018 because both extend `tests/integration/product-collections.acceptance.ts`.
- T019 follows all implementation tasks. T020 follows permitted exact-revision Codex checks and delivery.

### Parallel opportunities

- T005 and T006 touch separate schema files and may proceed in parallel after Phase 2.
- T003 can proceed alongside schema work; T004 depends on its distinct test file and can be prepared after the lifecycle boundaries are agreed.
- T013 and T014 use separate test files and may proceed in parallel after Phase 2.
- Owner harness preparation T011 and public Owner-case preparation T018 target separate concerns; prepare only after the relevant implementation interfaces are stable. Add T018 after T012 because they share an acceptance file.

## Parallel examples

```text
After Phase 2:
  T003 Collection/snapshot unit rules in tests/unit/collection-service.test.ts
  T005 Collection schema in server/src/content-types/collection/schema.ts
  T006 Product relation/private snapshot schema in server/src/content-types/product/schema.ts

During US2:
  T013 public collection unit coverage in tests/unit/public-collections.test.ts
  T014 existing public catalog regression assertions in tests/unit/public-catalog.test.ts
```

## Implementation strategy

1. Complete shared registration and dispatch, then implement the P1 curation/lifecycle story as the MVP.
2. Codex writes and runs only isolated unit tests plus permitted source checks. Owner-acceptance cases are prepared but remain unexecuted.
3. After the P1 source boundary is stable, implement the additive P2 API and its isolated unit coverage without changing existing Product DTOs or routes.
4. Deliver the implementation revision for independent Architect review and Owner approval. Owner executes only the guarded V1–V6 dynamic acceptance after the required exact-revision unit/source checks pass.
5. Keep Issue #4 open; Feature 003 task completion does not close or waive its release gates.
