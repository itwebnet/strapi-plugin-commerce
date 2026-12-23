---
description: "Dependency-ordered implementation and validation tasks for Commerce Brands"
---

# Tasks: Commerce Brands

**Input**: Approved design documents in `/specs/008-commerce-brands/` at PLAN SHA `1c452e3f00a5b4cdb6ad2867104c8e47f618bc14`.

**Prerequisites**: Approved `spec.md`, `plan.md`, `data-model.md`, `research.md`, `contracts/`, and `quickstart.md`.

**Organization**: Tasks are grouped by the three P1 user stories. Implementation, Codex-isolated unit/source verification, preparation of Owner dynamic checks, and Owner execution are explicitly separate. Prepared checks remain unchecked until actually executed by the assigned role.

**Scope boundary**: Implement Feature 008 only. Use additive Strapi-owned schema sync; no custom migration, backfill, ABS/frontend change, automatic RBAC grant, or architecture expansion. Keep Feature 007 T025 open. Codex does not execute integration, non-unit contract/regression, E2E, UI, database, Strapi, runtime, or Compose checks.

## Phase 1: Setup and source-of-truth alignment

**Purpose**: Establish Feature 008 implementation boundaries and canonical paths before feature changes.

- [ ] T001 Confirm implementation branch/base and approved Feature 008 requirements in `specs/008-commerce-brands/spec.md`, design in `specs/008-commerce-brands/plan.md`, field rules in `specs/008-commerce-brands/data-model.md`, and contracts in `specs/008-commerce-brands/contracts/` before source edits.
- [ ] T002 Map every new public Brand route and Product DTO addition to the canonical Feature 001 contract in `specs/001-commerce-catalog/contracts/openapi.yaml`; retain Feature 008-specific contract in `specs/008-commerce-brands/contracts/openapi.yaml`.

## Phase 2: Foundational implementation boundaries

**Purpose**: Add Brand to the existing native plugin and guarded catalog boundaries without creating a parallel framework.

- [ ] T003 [P] Register `plugin::commerce.brand` content type in `server/src/content-types/index.ts` and `server/src/uids.ts`, following existing registry conventions.
- [ ] T004 Define native Brand Draft & Publish schema and Product's optional unidirectional Brand relation plus private nullable `brandDocumentId` in `server/src/content-types/brand/schema.ts` and `server/src/content-types/product/schema.ts`; implement `Brand.name`, `Brand.slug`, `Brand.logo`, `Brand.description`, and `Brand.unpublishBehavior` per `specs/008-commerce-brands/data-model.md` (Brand fields); keep existing Products unbranded with no backfill.
- [ ] T005 Extend the existing Product/Brand mutation dispatch and classification in `server/src/services/catalog-mutation.ts` and `server/src/services/catalog-integrity.ts` so all supported mutations remain inside the approved lock, transaction, savepoint, authorization, and bulk boundaries; do not add an alternate write API.
- [ ] T006 Add the Brand-specific lifecycle orchestration in `server/src/services/brand-service.ts`, using existing transaction primitives and sequential operations; stop for architecture review if relation/snapshot-only writes cannot preserve Product data, metadata, and status as required by `specs/008-commerce-brands/contracts/lifecycle.md`.

## Phase 3: User Story 1 - Manage brands and associate products (Priority: P1)

**Goal**: Administrators manage Brands through native Content Manager and assign each Product zero or one Brand across category boundaries.

**Independent Test**: In an isolated Strapi instance, manage a Brand and assign/clear/switch Product Brand values across two categories; verify D&P, field rules, mode-dependent assignment, global cross-version uniqueness, and unchanged Product fields/status.

### Implementation

- [ ] T007 [US1] Implement stable trim/case-insensitive normalization and all-draft/published name and slug checks excluding both versions of the same logical Brand in `server/src/services/catalog-integrity.ts`; enforce on save and publish under the existing exclusive mutation lock and require name/slug only for publication.
- [ ] T008 [US1] Derive Product draft `brandDocumentId` from the saved complete native `brand` relation on create, update, and clone; discard caller snapshot input and preserve published snapshot/other Product fields in `server/src/services/catalog-mutation.ts` and `server/src/services/product-service.ts`.
- [ ] T009 [US1] Validate Product Brand publish/discard lifecycle in `server/src/services/catalog-mutation.ts` and `server/src/services/product-service.ts`: publish the draft logical association, permit association to unpublished Keep/Hide Brands, reject unpublished Detach Brands, and restore discard selector from published logical ID only when the Brand draft anchor exists; roll back if required consistency cannot be preserved.
- [ ] T010 [US1] Implement native Content Manager field visibility/editability and native entity/action/field permission integration for Brand and Product in `server/src/content-types/brand/schema.ts`, `server/src/content-types/product/schema.ts`, and `server/src/content-types/index.ts`; keep `brandDocumentId` private and grant no roles automatically.
- [ ] T011 [US1] Preserve native Product clone and bulk authorization behavior while applying the complete-relation snapshot rules in `server/src/services/catalog-mutation.ts` and `server/src/services/product-service.ts`.

### Unit test preparation (Codex prepares; tests are not run in this task)

- [ ] T012 [P] [US1] Add isolated tests in `tests/unit/brand-integrity.test.ts` for normalized same-Brand exemption, all-version cross-Brand collisions, values remaining occupied in either status, and incomplete draft versus publication requirements.
- [ ] T013 [P] [US1] Add isolated tests in `tests/unit/product-brand-lifecycle.test.ts` for create/update/clone snapshot derivation, private input stripping, publish copy, discard restoration/rejection, unpublished-mode assignment, and no-brand compatibility.

### Owner dynamic-check preparation (prepare only; execution is Owner-only)

- [ ] T014 [US1] Prepare isolated Strapi/Content Manager acceptance cases in `tests/integration/brand-administration.test.ts` for native create/edit/publish/discard/clone, relation selector behavior, Product cross-category association, global uniqueness, role/field/entity RBAC, and private snapshot protection; do not execute in Codex.

## Phase 4: User Story 2 - Publish brands and control product visibility (Priority: P1)

**Goal**: Keep, Hide, and Detach behavior controls public availability and associations without changing Product publication status; cleanup is atomic.

**Independent Test**: For each mode, unpublish and republish an associated Brand; verify visibility on every Product route, association lifecycle across draft/published Product versions, product preservation/status, immediate mode changes, current saved draft mode selection, and full rollback under injected failure.

### Implementation

- [ ] T015 [US2] Implement Brand save/publish/unpublish/delete and unpublished-mode changes in `server/src/services/brand-service.ts` and `server/src/services/catalog-mutation.ts`: Keep is default; latest saved draft mode controls unpublish; an unpublished mode change applies immediately; switching modes never recreates detached associations.
- [ ] T016 [US2] Implement Detach and physical-delete cleanup of only the target Brand relation and private logical snapshot across all affected draft and published Product physical rows in `server/src/services/brand-service.ts`; preserve all other Product fields, audit metadata and publication status, and make cleanup plus Brand operation one rollback-safe savepoint.
- [ ] T017 [US2] Implement public Brand DTO construction, list/detail/product-by-brand reads, published Brand resolution and optional Product `brand` projection in `server/src/services/public-catalog.ts` and `server/src/controllers/catalog.ts`; expose published Brand information only and omit `brand` for unbranded Products and Products attached to unpublished Keep Brands.
- [ ] T018 [US2] Add anonymous read-only Brand routes in `server/src/routes/catalog.ts` and controller handlers in `server/src/controllers/catalog.ts` for `GET /brands`, `GET /brands/{documentId}`, and `GET /brands/{documentId}/products`, preserving established pagination, sanitization, ordering and generic unavailable errors.
- [ ] T019 [US2] Apply the shared Hide predicate before eligibility pagination and `hasMore` calculation in every public Product surface in `server/src/services/public-catalog.ts`: Product list/detail, category products, nested collection products, and Brand products; fail closed with the established generic unavailable response for missing Brand or invalid mode snapshots.
- [ ] T020 [US2] Add Brand to the existing UID-driven GraphQL Shadow CRUD suppression in `server/src/services/graphql.ts`, using the Brand UID registered in `server/src/uids.ts`, so no generated GraphQL surface exposes Brand or private Product fields.

### Unit test preparation (Codex prepares; tests are not run in this task)

- [ ] T021 [P] [US2] Add isolated unit coverage in `tests/unit/brand-service.test.ts` for Keep/Hide/Detach, both Product versions, saved draft mode selection, immediate unpublished mode change, deletion in every mode, preservation invariants and injected cleanup failure rollback orchestration.
- [ ] T022 [P] [US2] Add isolated projection/controller tests in `tests/unit/public-brand.test.ts` and `tests/unit/public-catalog.test.ts` for Brand list/detail/products, published-only DTOs, optional Product brand projection, identical Hide filtering on each route, pre-pagination filtering, errors and legacy unbranded DTO behavior.

### Owner dynamic-check preparation (prepare only; execution is Owner-only)

- [ ] T023 [US2] Prepare native Strapi lifecycle and fault-injection scenarios in `tests/integration/brand-lifecycle.test.ts` for all mode transitions, both Product versions, native bulk path, actual D&P relation behavior, physical delete, atomic rollback, preservation of Product data/status/audit metadata, and Content Manager Published-tab behavior; do not execute in Codex.

## Phase 5: User Story 3 - Discover published brands and their products (Priority: P1)

**Goal**: Buyers can read published Brands and eligible associated Products, and public Products show a published Brand while retaining existing behavior when unbranded.

**Independent Test**: Exercise Brand list/detail/products and existing Product/category/collection routes with published, unpublished Keep/Hide, detached, and absent Brands; confirm strict anonymous read-only DTO and pagination behavior and existing catalog fields/eligibility.

### Implementation

- [ ] T024 [US3] Update the canonical Product and response schemas, reusable parameters/errors, and new Brand operations in `specs/001-commerce-catalog/contracts/openapi.yaml`; keep `specs/008-commerce-brands/contracts/openapi.yaml` aligned and ensure the optional Product `brand` shape is additive, published-only, and absent for unbranded Products.
- [ ] T025 [US3] Verify and update the public contract examples and endpoint behavior notes in `specs/001-commerce-catalog/contracts/administration.md` only where it is the existing canonical API/admin contract; do not alter unrelated Feature 007 artifacts or its open T025.
- [ ] T026 [US3] Add isolated regression unit coverage in `tests/unit/public-catalog.test.ts`, `tests/unit/catalog-integrity.test.ts`, `tests/unit/catalog-transaction.test.ts`, `tests/unit/public-collections.test.ts`, and `tests/unit/variant-lifecycle.test.ts` for unchanged category, collection, variant, media, eligibility, pagination, and no-brand behavior alongside Brand support.

### Owner dynamic-check preparation (prepare only; execution is Owner-only)

- [ ] T027 [US3] Prepare non-unit API contract, anonymous/admin RBAC, strict query/error, media privacy, cross-route pagination, existing-catalog regression, fresh install, retained-data upgrade, and repeat-startup scenarios under `tests/integration/brand-public-api.test.ts` and `specs/008-commerce-brands/quickstart.md`; do not execute in Codex. Existing Products remain unbranded; native Strapi sync is the sole schema owner and no custom migration/backfill is required.

## Phase 6: Codex unit/source verification (execution limited to permitted checks)

**Purpose**: Execute isolated unit tests and non-runtime source/document checks for the exact implementation tree. Do not execute any prepared dynamic check.

- [ ] T028 Run the isolated unit groups named in approved Feature 008 tasks and report exact commands/output for brand normalization/all-version uniqueness, Product snapshot lifecycle, mode orchestration/rollback, public filtering/projection, and existing catalog regression; record executed versus unexecuted checks in `specs/008-commerce-brands/quickstart.md`.
- [ ] T029 Run permitted non-runtime TypeScript/source checks and document/OpenAPI consistency checks for Feature 008, inspecting each command first to ensure it does not invoke integration/runtime tests; record exact commands/output and scope in `specs/008-commerce-brands/quickstart.md`.

## Phase 7: Owner dynamic validation (execution exclusively by Owner after Architect static approval)

**Purpose**: Run required non-unit checks only after exact-revision Architect static approval and successful required Codex unit/source verification. Codex prepares scenarios but never marks them passed or executes them.

- [ ] T030 Owner runs the guarded Strapi/PostgreSQL integration, non-unit contract/regression, native UI/RBAC, and runtime acceptance scenarios from `specs/008-commerce-brands/quickstart.md` against the Architect-approved exact source SHA and returns actual output for Architect evaluation.
- [ ] T031 Owner verifies fresh installation, additive retained-data upgrade from the approved Commerce baseline, repeat startup, preservation of existing catalog/admin data, and existing no-brand behavior using the guarded procedure in `specs/008-commerce-brands/quickstart.md`, then returns actual output; no destructive test-host, ABS, or PROD data is touched.

## Dependencies & Execution Order

### Phase dependencies

- Setup (Phase 1) precedes all implementation.
- Foundational work (Phase 2) precedes all user stories.
- US1, US2, and US3 share Brand/Product foundation; US2 depends on US1's entities and mutation boundary. US3 depends on US1 association snapshots and US2's common public visibility rules. Deliver in priority order, not as independent parallel stories.
- Unit test preparation tasks may be developed alongside their corresponding implementation only when interfaces are stable; unit execution (T028) follows all applicable source and test changes.
- Dynamic preparation tasks do not constitute successful validation. Owner execution (T030-T031) is gated on Architect static approval and successful exact-revision unit/source checks.
- Do not advance to IMPLEMENT before this TASKS stage receives independent Architect review and Owner approval.

### Parallel opportunities

- T003 and T004 can proceed in parallel after source-of-truth alignment, subject to avoiding shared-file conflicts.
- Within US1, T012 and T013 are separate unit-test files and can be authored in parallel after lifecycle contracts are stable.
- Within US2, T021 and T022 can be authored in parallel after service/projection interfaces are stable.
- No story-level parallel execution is assumed because all three P1 stories share the same logical association and public eligibility boundary.

## Parallel Examples

```text
US1 after the Product/Brand lifecycle interfaces are fixed:
Task T012: unit Brand normalization and uniqueness cases in tests/unit/brand-integrity.test.ts
Task T013: unit Product association snapshot cases in tests/unit/product-brand-lifecycle.test.ts

US2 after service and public projection interfaces are fixed:
Task T021: unit Brand lifecycle and rollback orchestration cases in tests/unit/brand-service.test.ts
Task T022: unit projection and cross-route Hide behavior in tests/unit/public-brand.test.ts and tests/unit/public-catalog.test.ts
```

## Implementation Strategy

1. Establish native Brand/Product schema and guarded mutation foundations.
2. Deliver US1 as the first coherent increment: administration, association, uniqueness and logical snapshots.
3. Deliver US2: transactional lifecycle behavior and consistent public filtering/projection.
4. Deliver US3: canonical API contract updates and existing catalog regression coverage.
5. Codex runs only isolated unit and permitted source/document checks. Architect independently reviews the exact remote revision before Owner dynamic validation.
6. Owner executes the prepared non-unit checks and returns actual output. Feature 007 T025 remains open and separate.

## Independent test criteria by story

- **US1**: Native Brand administration works; Product can have zero/one Brand across categories; all-version normalized uniqueness and publication requirements hold; private snapshot cannot be caller controlled.
- **US2**: Each mode produces its specified visibility and association result on draft/published Product versions; Product data/status are preserved; delete/detach are atomic and failures roll back.
- **US3**: Published Brand endpoints and Product brand projection match canonical OpenAPI; Hide applies before pagination on every Product route; unbranded and existing catalog behavior remain compatible.

## Requirement traceability

- **FR-001–003; SC-001–002**: T003–T014 (native independent Brand, optional Product relation, administration, uniqueness, publication requirements, and mode-aware assignment).
- **FR-004–008, FR-014–015; SC-003, SC-006–009**: T015–T016, T021, T023, T030 (publication modes, saved draft mode, immediate changes, detach/delete preservation and atomic rollback across both Product versions).
- **FR-009–011; SC-004**: T017–T019, T022–T023, T027, T030 (published Brand API and Product projection, hidden/unpublished behavior, all Product routes).
- **FR-012; SC-005**: T024–T029 (canonical contract compatibility, existing catalog unit regressions, and Owner dynamic regression checks).
- **FR-013**: Scope boundary and T030–T031 explicitly exclude ABS/frontend and prohibit touching ABS/PROD data.

## Notes

- Migration impact: additive Brand and Product relation/snapshot schema only; no backfill or custom migration. Existing Products remain unbranded. Owner-only fresh-install, retained-data-upgrade and repeat-startup evidence is mandatory and pending.
- Task IDs are sequential. Every task has a checkbox and file path(s); `[P]` appears only for separable files/checks. User-story labels map to `spec.md` stories.
- Test preparation is not test execution. Dynamic scenarios are Owner-only and remain unchecked until actual Owner output is reviewed.
