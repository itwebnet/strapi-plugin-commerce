---
description: "Task list for Feature 010 Product slug implementation"
---

# Tasks: SEO-friendly Product URLs

**Input**: Approved design documents in `specs/010-seo-product-urls/`.

**Prerequisites**: Owner-approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/openapi.yaml`, and `quickstart.md`.

**Stage boundary**: This file defines later IMPLEMENT and VALIDATE preparation only. TASKS delivery does not authorize implementation. Source changes and validation execution remain gated by Architect review and Owner approval of TASKS.

**Tests**: Prepare and run only isolated unit tests and permitted non-runtime source/type checks during IMPLEMENT, after its authorization. Prepare but do not execute integration, upgrade, contract, E2E, database, or runtime checks; those are Owner-run after Architect static approval and passing required exact-revision unit/source checks.

**Organization**: User stories retain the identifiers from `spec.md`. The implementation sequence is dependency-first: retained-catalog upgrade (US3), slug management (US1), then public lookup (US2).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Tasks can proceed in parallel because they touch independent files and have no dependency on unfinished work.
- **[Story]**: User story label maps to `spec.md`.
- Every task uses the required checkbox, sequential ID, optional `[P]`, applicable story label, and concrete file path.

## Path Conventions

- Implementation paths are repository-relative and follow `plan.md`'s expected touchpoints.
- Feature specifications and API contracts remain under `specs/`.

## Phase 1: Setup

**Purpose**: No project initialization, dependency, or infrastructure work is required or authorized. Preserve the existing Strapi, TypeScript, PostgreSQL, reservation, lock, and transaction mechanisms.

## Phase 2: Foundational

**Purpose**: Make Product a supported native UID and slug owner before backfill, lifecycle, or public lookup work.

- [ ] T001 Add optional native UID `slug` targeting `name` to `server/src/content-types/product/schema.ts`; cite `data-model.md` Product.slug and preserve incomplete-draft saves. Trace: FR-001–FR-002; SC-001.
- [ ] T002 Extend the existing normalized reservation owner operations in `server/src/services/catalog-slug-reservation.ts` to recognize `entityType: product`, retaining the existing ledger, composite unique index, transaction behavior, and other entity namespaces. Trace: FR-004; SC-007.

**Checkpoint**: Product uses the existing UID and reservation mechanisms; no new model, table, index, service, dependency, or mutation boundary exists.

## Phase 3: User Story 3 - Upgrade an existing product catalog safely (Priority: P1)

**Goal**: Backfill Product slugs on clean and retained catalogs without changing identity, publication state, variants, commercial data, or any non-slug field.

**Independent Test**: Owner-run clean-install and Feature 009-retained-catalog procedures compare Product and Variant identities and data before/after; verify deterministic allocation, published-only reservations, rollback/retry, and marker idempotence.

### Implementation

- [ ] T003 [US3] Extend the existing Product catalog backfill in `server/src/services/catalog-slug-backfill.ts` to select physical draft/published Product rows (including locale where present), preserve all nonblank existing slugs, and generate candidates only for missing slugs with usable names. Trace: FR-011; SC-005, SC-007.
- [ ] T004 [US3] Allocate missing Product slugs deterministically in `server/src/services/catalog-slug-backfill.ts` using Feature 009 ordering and numeric suffix rules; allow same-document draft/published values, leave incomplete drafts slugless, and fail transactionally on conflicting pre-existing values rather than rewriting them. Trace: FR-004, FR-011; SC-005, SC-007.
- [ ] T005 [US3] Update only the resolved Product slug column by physical row ID and reserve only current published Product values in `server/src/services/catalog-slug-backfill.ts`; atomically write Product values, reservations, and `catalog-product-slug-backfill-v1` while preserving `catalog-slug-backfill-v1`. Trace: FR-008, FR-011; SC-005–SC-007.
- [ ] T006 [US3] Wire the Product-only backfill after the existing Feature 009 pass in `server/src/index.ts`, preserving single-leader schema-sync/backfill operation and making completed Product bootstrap idempotent. Trace: FR-011; SC-005.
- [ ] T007 [P] [US3] Add isolated backfill unit cases in `tests/unit/catalog-slug-backfill.test.ts` for Feature 009 marker already set, clean/no-marker ordering, preservation, deterministic suffixes, same-document versions, incomplete drafts, published-only reservations, failure rollback contract, retry, and Product marker no-op. Trace: FR-011; SC-005, SC-007.
- [ ] T008 [P] [US3] Prepare Owner-run clean-install and retained-catalog proof in `specs/010-seo-product-urls/quickstart.md`, including single-leader startup, source/config identity, Product/Variant and existing reservation preservation, collisions, rollback/retry, and marker idempotence; do not execute it. Trace: FR-011; SC-005, SC-007.

**Checkpoint**: Backfill changes only Product slug values, Product reservations, and the Product marker in one transaction. Feature 009 marker and non-Product state remain intact.

## Phase 4: User Story 1 - Manage a stable product address (Priority: P1)

**Goal**: Generate editable Product UIDs, preserve established values on rename, enforce Product-wide ownership, and maintain permanent publication history through existing lifecycle guards.

**Independent Test**: Isolated unit cases prove generated/manual/stable slug behavior, normalized uniqueness and same-document exemption, explicit publication ownership, clone rejection, lifecycle retention, and reservation-failure rollback. Owner later exercises supported Content Manager/Document Service paths and Product/Variant guards.

### Implementation

- [ ] T009 [US1] Extend the existing Product paths in `server/src/services/catalog-mutation.ts` to generate an absent slug through the native UID mechanism on supported draft create/update/clone operations, retain explicit edits, preserve established slugs on name-only rename, and permit slugless incomplete drafts. Trace: FR-001–FR-003, FR-007; SC-001–SC-002.
- [ ] T010 [US1] Apply normalized Product-wide slug conflict checks in `server/src/services/catalog-mutation.ts` for draft and published physical versions and reservation history, exempting versions of the same documentId and rejecting conflicting clone/manual ownership while retaining current transaction locks. Trace: FR-004, FR-010; SC-007.
- [ ] T011 [US1] Extend successful explicit Product publication handling in `server/src/services/catalog-mutation.ts` to atomically reserve current and prior published slugs and preserve existing Product/Variant publication validation, authorization, and rollback behavior. Trace: FR-007–FR-008; SC-006–SC-007.
- [ ] T012 [US1] Cover Product unpublish, republish, discard, and delete ownership behavior in `server/src/services/catalog-mutation.ts`: published keys remain permanently reserved, draft-only edits add no history, and only the original documentId can reuse its history. Trace: FR-008, FR-010; SC-006–SC-007.
- [ ] T013 [P] [US1] Add isolated Product reservation and mutation regression cases in `tests/unit/catalog-slug-reservation.test.ts` and `tests/unit/catalog-slug-mutation.test.ts` for type scope, normalization, D&P ownership, clone/manual conflicts, explicit publication, Product/Variant guards, unpublish/delete, same-owner history reuse, and transaction rollback. Trace: FR-002–FR-004, FR-007–FR-008; SC-001–SC-002, SC-006–SC-007.
- [ ] T014 [P] [US1] Prepare Owner-run Product lifecycle and concurrency steps in `specs/010-seo-product-urls/quickstart.md` for create/edit/rename/clone, explicit publish, draft-only changes, collisions, unpublish/republish/delete, and Product/Variant eligibility; do not execute them. Trace: FR-002–FR-008; SC-001–SC-003, SC-006–SC-007.

**Checkpoint**: Product writes preserve existing mutation and publication guards; only successful publication creates permanent published slug ownership.

## Phase 5: User Story 2 - Find a public product by its readable address (Priority: P1)

**Goal**: Resolve current and historical slugs to the same eligible public Product projection, return its current canonical slug, and add slug to every public Product DTO without changing documentId APIs or outer catalog DTOs.

**Independent Test**: Isolated unit cases cover current/history resolution, canonical `data.slug`, existing Product/Variant eligibility, generic errors, route validation, and additive DTO fields. Owner later compares list, documentId, and slug responses and verifies historical frontend one-hop redirect inputs.

### Implementation

- [ ] T015 [US2] Add `GET /products/by-slug/{slug}` before the variable Product documentId route in `server/src/routes/catalog.ts` and add controller path validation/dispatch in `server/src/controllers/catalog.ts`; accept no query parameters and use generic 400/404/503 behavior. Trace: FR-005–FR-006, FR-012; SC-003–SC-004, SC-006.
- [ ] T016 [US2] Extend `server/src/services/public-catalog.ts` to resolve current and historical Product reservation keys within the existing read lock and return the current Product projection only when existing Product and Variant eligibility succeeds. Trace: FR-005–FR-009; SC-003, SC-006.
- [ ] T017 [US2] Add the exact current Product slug to the shared Product projector in `server/src/services/public-catalog.ts` for list/detail and nested Category, Collection, and Brand Product results, preserving all other fields and outer DTOs. Trace: FR-005, FR-009–FR-013; SC-003–SC-004, SC-006.
- [ ] T018 [P] [US2] Add isolated route, controller, and projection cases in `tests/unit/public-catalog.test.ts` for current/history canonical resolution, malformed/unsupported query 400, unavailable/ineligible 404, read failure 503, documentId compatibility, and every Product-returning projection. Trace: FR-005–FR-009, FR-012; SC-003–SC-004, SC-006.
- [ ] T019 [P] [US2] Synchronize the closed Product schemas with the additive required `slug` in `specs/001-commerce-catalog/contracts/openapi.yaml`, `specs/008-commerce-brands/contracts/openapi.yaml`, and `specs/009-seo-catalog-urls/contracts/openapi.yaml`; preserve nested Category slug requirements and all existing non-slug fields, media constraints, pagination, eligibility, and `additionalProperties: false`. Trace: FR-005–FR-006, FR-009, FR-012–FR-013; SC-003–SC-004, SC-006.
- [ ] T020 [P] [US2] Review and synchronize any closed Product-returning schemas in `specs/003-product-collections/contracts/openapi.yaml` and other Product-returning contract references; add the Feature 010 Product route/list/detail contract in `specs/010-seo-product-urls/contracts/openapi.yaml` without weakening strict validation or changing outer Category, Collection, or Brand DTOs. Trace: FR-005–FR-006, FR-009, FR-012–FR-013; SC-003–SC-004, SC-006.
- [ ] T021 [P] [US2] Prepare Owner-run public API acceptance in `specs/010-seo-product-urls/quickstart.md` for current/history lookup, exact canonical DTO, eligibility and generic errors, query rejection, documentId compatibility, and frontend direct-redirect comparison; do not execute it. Trace: FR-005–FR-009, FR-012; SC-003–SC-004, SC-006.

**Checkpoint**: Current and historical keys return the current eligible DTO and exact `data.slug`; Commerce does not issue HTTP 301, and existing documentId and nested Product responses stay compatible.

## Phase 6: Cross-cutting verification and traceability

**Purpose**: Verify implementation coverage and prepare all required evidence while preserving the Codex/Architect/Owner responsibility boundary.

- [ ] T022 Review implementation and task coverage against `specs/010-seo-product-urls/spec.md`, `plan.md`, `data-model.md`, and every FR-001–FR-013 and SC-001–SC-007; record only actual evidence and unresolved work in `specs/010-seo-product-urls/quickstart.md`. Trace: FR-001–FR-013; SC-001–SC-007.
- [ ] T023 Inspect the relevant npm commands, activate and verify the project Node/npm versions, then run only `npm run unit:compile`, targeted compiled isolated unit files, and `npm run typecheck`; record exact outputs and source SHA in `specs/010-seo-product-urls/quickstart.md`. Do not run aggregate or dynamic suites. Trace: FR-001–FR-012; SC-001–SC-007.
- [ ] T024 Prepare the exact-SHA Owner validation checklist in `specs/010-seo-product-urls/quickstart.md` covering clean install, Feature 009 retained-catalog upgrade, preservation, rollback/retry/idempotence, lifecycle, public API, and all applicable approved PLAN checks; mark execution pending until Architect static approval and Owner returns actual outputs. Trace: FR-001–FR-013; SC-001–SC-007.

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: No setup tasks or dependency changes.
- **Foundational (Phase 2)**: T001–T002 establish native Product UID and existing-ledger Product ownership support.
- **US3 retained-catalog upgrade (Phase 3)**: T003–T006 depend on T001–T002; T007 and T008 depend on the backfill behavior and can be prepared after its contract is fixed.
- **US1 slug lifecycle (Phase 4)**: T009–T012 depend on T001–T002 and the established reservation/backfill ownership rules; T013–T014 cover isolated units and Owner procedure preparation.
- **US2 public lookup (Phase 5)**: T015–T017 depend on US1 publication ownership and the existing public Product projection; T018–T021 can proceed in parallel after the API/DTO contract is fixed.
- **Cross-cutting (Phase 6)**: T022–T024 follow all implementation tasks. T023 is Codex-only unit/source execution during authorized IMPLEMENT. T024 prepares Owner checks and does not execute them.

### User story dependencies

- **US3 (P1)**: First implementation increment after foundational UID/ownership support; supplies retained-catalog slugs and initial published reservations.
- **US1 (P1)**: Follows US3 and defines ongoing generation, ownership, and publication-history writes.
- **US2 (P1)**: Follows US1 and reads the ownership/current state it establishes.

### Validation ownership

- **Codex during authorized IMPLEMENT**: Prepare and execute only isolated unit cases in T007, T013, and T018, plus permitted source/type checks in T023. No live services, databases, containers, Strapi, integration, non-unit contract, E2E, or runtime check.
- **Architect**: Independently statically reviews the exact delivered remote SHA without running tests.
- **Owner after Architect static approval and passing required exact-SHA unit/source checks**: Executes the prepared retained-data, integration, non-unit contract/regression, E2E, and runtime acceptance checks in T008, T014, T021, and T024 through guarded terminal procedures and returns actual output.
- **Feature 009 release gate #4**: Remains open; no Feature 009 evidence is treated as Product proof or as closing that gate.

### Parallel opportunities

- T007 and T008 can be prepared independently once the backfill contract is fixed.
- T013 and T014 can be prepared independently once mutation/reservation interfaces are fixed.
- T018, T019, T020, and T021 touch separate test, contract, and procedure files after the public DTO/API contract is settled.
- User stories are sequential because retained ownership, publication history, and public resolution share the reservation and projection behavior.

## Implementation Strategy

1. Establish the Product UID and shared-ledger entity support.
2. Deliver US3 backfill and retained-data proof preparation first; do not change unrelated catalog state.
3. Deliver US1 lifecycle and ownership behavior with isolated regression coverage.
4. Deliver US2 current/history lookup and synchronized strict Product contracts.
5. Complete cross-cutting FR/SC traceability and Codex-permitted unit/source evidence.
6. Stop for Architect static review and Owner approval. Owner dynamic validation remains pending until the exact delivered revision clears the required gates.

## Notes

- `[P]` indicates distinct files and no dependency on unfinished tasks.
- Existing `documentId` remains Product identity; Product slugs extend only the Product namespace.
- No HTTP redirect, new slug service/table/index/migration engine/dependency, separate mutation boundary, ABS change, or unrelated catalog behavior is in scope.
