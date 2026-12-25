# Tasks: SEO-friendly Catalog URLs

**Input**: Approved design documents in `specs/009-seo-catalog-urls/`

**Prerequisites**: Approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/openapi.yaml`, and `quickstart.md`.

**Stage boundary**: This file defines IMPLEMENT work only. Completed tasks are checked against observed implementation and permitted verification; remaining implementation and Owner-only dynamic checks stay open until actually completed.

**Tests**: Prepare and run only isolated unit tests and permitted non-runtime source/type checks during IMPLEMENT. Prepare, but do not execute, database, integration, upgrade, acceptance, and runtime checks; those are Owner-run after Architect static approval.

**Organization**: Tasks follow the approved user stories, ordered by technical dependency: US2 retained-data upgrade and storage, US1 slug lifecycle, then US3 public resolution.

## Phase 1: Setup

**Purpose**: No new project setup is required. Preserve the approved Strapi 5.67.0, TypeScript, PostgreSQL, and existing Commerce transaction boundaries.

## Phase 2: Foundational

**Purpose**: No separate infrastructure or dependency is authorized. The schema-managed internal model and existing transaction boundary are implemented in US2 before dependent story work.

## Phase 3: User Story 2 - Upgrade an existing catalog (Priority: P1)

**Goal**: Add Category and Collection native UID fields and initialize permanent published slug ownership without changing existing catalog data, identity, relationships, publication state, or Brand UID values.

**Independent Test**: Owner runs the guarded clean-install and retained-data upgrade procedure in `specs/009-seo-catalog-urls/quickstart.md`, comparing physical D&P rows and relations before/after; verify deterministic unique backfill, published-only initial reservations, rollback/retry, and idempotent second startup.

### Implementation

- [X] T001 [US2] Add optional native `uid` `slug` attributes targeting `name` to Category and Collection schemas, retaining Brand's existing UID declaration, in `server/src/content-types/category/schema.ts`, `server/src/content-types/collection/schema.ts`, and `server/src/content-types/brand/schema.ts`; cite `data-model.md` Category.slug, Collection.slug, and Brand.slug.
- [X] T002 [US2] Define the private Slug Reservation database model (`entityType`, normalized `slugKey`, `ownerDocumentId`) and composite unique index in `server/src/services/catalog-slug-reservation.ts`, following `data-model.md` SlugReservation fields and invariants.
- [X] T003 [US2] Register the internal reservation model before database model construction in `server/src/register.ts`, without adding a content type or public CRUD route.
- [X] T004 [US2] Implement post-schema bootstrap backfill in `server/src/services/catalog-slug-backfill.ts` and wire it to `server/src/index.ts`; use the existing exclusive `withCatalogTransaction` lock, metadata-resolved physical table/column identifiers, and one transaction for targeted scalar updates, reservations, and the `catalog-slug-backfill-v1` Core Store marker.
- [X] T005 [US2] Implement deterministic missing Category/Collection UID allocation in `server/src/services/catalog-slug-backfill.ts`: preload existing values/reservations, sort per `plan.md`, allocate numeric suffixes without displacing existing values, permit same-document D&P versions, leave unusable-name drafts slugless, and never write Brand UID values.
- [X] T006 [P] [US2] Add isolated unit coverage in `tests/unit/catalog-slug-backfill.test.ts` for deterministic ordering/suffix allocation, same-document D&P handling, blank-name drafts, published-only initial reservation selection, marker retry/idempotency logic, and failure rollback contract using fakes only.
- [X] T007 [P] [US2] Prepare Owner-only clean-install, retained-data preservation, single-leader upgrade, failure/retry, and repeat-startup acceptance steps in `specs/009-seo-catalog-urls/quickstart.md`; include source SHA/config identity and physical row, relation, media, status, and Brand UID evidence without running them.

**Checkpoint**: Upgrade preserves every non-slug physical value and initializes only actual current published ownership keys. No dynamic check is run by Codex.

## Phase 4: User Story 1 - Manage catalog slugs and publication history (Priority: P1)

**Goal**: Generate and validate editable slugs while preserving rename stability, draft isolation, permanent ownership, and atomic publication history across Category, Collection, and Brand.

**Independent Test**: Isolated unit tests cover candidate generation, normalized type-scoped uniqueness, same-document exemptions, all supported lifecycle actions, and rollback. Owner later executes CRUD, publish/unpublish, bulk, uniqueness, concurrency, clone, discard, and delete scenarios from `quickstart.md`.

### Implementation

- [X] T008 [US1] Extend the existing catalog mutation boundary in `server/src/services/catalog-mutation.ts` to invoke native UID generation for absent Category/Collection slugs on create, clone, and name-bearing update, preserve established slugs on rename, leave nameless drafts slugless, and validate supplied UID format and normalized type-scoped uniqueness across physical D&P versions and reservation owners.
- [X] T009 [US1] Implement reservation lookup, conflict checks, and idempotent owner-key insertion in `server/src/services/catalog-slug-reservation.ts` using `normalizeBrandValue`, same-document exemption, and the database composite unique index as the final concurrent reservation guard.
- [X] T010 [US1] Extend `server/src/services/catalog-mutation.ts` publish handling to capture the prior published slug and reserve prior/current published keys only after successful native publication, within the existing exclusive transaction/savepoint; preserve both document and ledger state on failure.
- [X] T011 [US1] Cover draft `create` (reject `create(status: 'published')` with `EXPLICIT_PUBLICATION_REQUIRED`), `update`, `publish`, `unpublish`, `discardDraft`, `clone`, and `delete` in the same mutation boundary in `server/src/services/catalog-mutation.ts`; draft create does not reserve a slug, successful explicit Publish reserves atomically, reservations persist through unpublish/discard/delete, and conflicting cloned ownership is rejected.
- [X] T012 [US1] Preserve supported Content Manager bulk publish/unpublish/delete traversal through the existing Document Service middleware and add focused source/unit coverage in `tests/unit/catalog-slug-mutation.test.ts` and `tests/unit/collection-lifecycle.test.ts` for lifecycle dispatch and reservation rollback behavior without live Strapi or a database.
- [X] T013 [P] [US1] Add isolated unit tests in `tests/unit/catalog-slug-reservation.test.ts` for normalization, type scope, draft/published conflicts across owners, same-document exemption, historical same-owner reuse, permanent other-owner conflicts, generated numeric suffixes, and explicit duplicate rejection.
- [X] T014 [P] [US1] Prepare Owner-only lifecycle and concurrency acceptance steps in `specs/009-seo-catalog-urls/quickstart.md`, including Content Manager and Document Service writes, bulk actions, reservation insert failure, unpublish/republish, clone, physical delete, and proof that deleted-owner keys remain unavailable.

**Checkpoint**: Draft-only values create no history; successful publication atomically extends permanent ownership; all approved Commerce writes preserve existing safety guarantees.

## Phase 5: User Story 3 - Retrieve catalog entities by slug (Priority: P1)

**Goal**: Add slug-based public lookup with current/history resolution while retaining documentId APIs, eligibility, projections, and generic error behavior.

**Independent Test**: Isolated unit tests exercise route validation and one-lock current/history projection behavior. Owner later checks the exact OpenAPI DTOs and 400/404/503, visibility, draft isolation, and canonical slug behavior in `quickstart.md`.

### Implementation

- [X] T015 [US3] Add `GET /categories/by-slug/:slug`, `GET /collections/by-slug/:slug`, and `GET /brands/by-slug/:slug` before variable documentId detail routes in `server/src/routes/catalog.ts`.
- [X] T016 [US3] Implement slug path validation and controller dispatch in `server/src/controllers/catalog.ts`; reuse existing generic public errors and preserve each documentId detail route's query-parameter rules.
- [X] T017 [US3] Extend `server/src/services/public-catalog.ts` to resolve normalized current or historical ownership and the current eligible published owner inside one existing `readPublicCatalog`/`withReadLock` transaction, reusing existing projection paths without nesting a read lock.
- [X] T018 [US3] Add required Category slug to the shared Category projector and Collection slug to list/detail projections in `server/src/services/public-catalog.ts`; keep Brand DTO unchanged and preserve nested Category DTO slug coverage in children, tree nodes, and Product.category.
- [X] T019 [P] [US3] Extend isolated coverage in `tests/unit/public-catalog.test.ts` for current/history owner resolution, canonical current slug output, unavailable-owner 404 behavior, malformed slug 400, infrastructure 503 mapping, and reuse of existing eligibility/projection behavior.
- [X] T020 [P] [US3] Update the Feature 009 public API contract in `specs/009-seo-catalog-urls/contracts/openapi.yaml` only as needed to match the implemented routes and additive DTO fields; preserve documentId operations and the specified canonical response paths (`data.category.slug` for Category, `data.slug` for Collection/Brand).
- [X] T021 [P] [US3] Prepare Owner-only API acceptance steps in `specs/009-seo-catalog-urls/quickstart.md` for current and historical slugs, exact DTO shapes, valid unknown/draft-only/unpublished/deleted/ineligible 404, invalid UID 400, infrastructure 503, query rules, documentId compatibility, and frontend one-hop 301 comparison; do not implement HTTP 301 in Commerce or ABS.

**Checkpoint**: Current and historical lookups return the existing current public DTO, and request-to-canonical slug comparison supports a direct frontend 301 without Commerce redirect behavior.

## Phase 6: Cross-cutting verification and traceability

**Purpose**: Close approved implementation scope with source-level evidence and reviewable Owner validation preparation.

- [X] T022 Review implementation and task coverage against every FR-001–FR-009 and SC-001–SC-011 in `specs/009-seo-catalog-urls/spec.md`, and update this `specs/009-seo-catalog-urls/tasks.md` only for traceability gaps within approved scope.
- [X] T023 Check `specs/009-seo-catalog-urls/contracts/openapi.yaml` and prepared Owner procedures in `specs/009-seo-catalog-urls/quickstart.md` against the approved `plan.md`, `data-model.md`, and public projection compatibility requirements; retain all unrelated/open Commerce checks as open.
- [X] T024 Run only the approved isolated unit tests and inspected non-runtime source/type checks for the exact implementation tree; record executed versus Owner-pending checks in `specs/009-seo-catalog-urls/quickstart.md` without running database, integration, build, Docker, Strapi, or runtime checks.

## Dependencies & Execution Order

### Requirements traceability

| Approved requirements | Implementing tasks |
|---|---|
| FR-001–FR-002; SC-001–SC-002 | T001, T008, T013 |
| FR-003, FR-003a, FR-009; SC-003, SC-007 | T008–T009, T011–T013 |
| FR-004; SC-004, SC-011 | T001–T007 |
| FR-005, FR-006; SC-005 | T015–T020 |
| FR-005a–FR-005d; SC-008–SC-009 | T009–T014, T017, T019 |
| FR-006a; SC-010 | T011, T014, T017, T019, T021 |
| FR-007–FR-008; SC-006 | T001, T004–T005, T008, T017–T018, T022–T023 |
| All FR-001–FR-009 and SC-001–SC-011 cross-check | T022–T024 |

### Phase Dependencies

- **Setup (Phase 1)**: No setup task; use the existing project toolchain and infrastructure.
- **Foundational (Phase 2)**: No separate foundation task; schema and reservation bootstrap in US2 provide the required foundation.
- **US2 (Phase 3)**: First implementation increment. T001–T005 are sequential schema/model/registration/backfill prerequisites; T006 and T007 depend on their corresponding backfill behavior and can be prepared alongside later independent work once paths/contracts are settled.
- **US1 (Phase 4)**: Depends on US2's native UID fields, internal model, normalized owner operations, and transactional bootstrap registration.
- **US3 (Phase 5)**: Depends on US2 reservation storage and US1 publication ownership semantics; route/projection work follows those contracts.
- **Cross-cutting (Phase 6)**: Depends on all implementation tasks. T024 is performed only during authorized IMPLEMENT and does not include Owner-only checks.

### User Story Dependencies

- **US2 (P1)**: First in dependency order; retained catalog upgrade and storage ownership are prerequisites for runtime uniqueness and public historical resolution.
- **US1 (P1)**: Depends on US2; implements all write-side slug lifecycle and reservation semantics.
- **US3 (P1)**: Depends on US2 and US1; reads the same ownership ledger and public current state produced by those stories.

### Validation Ownership

- **Codex during IMPLEMENT**: T006, T012, T013, T019 are isolated unit-test preparation; T024 may execute isolated unit tests and permitted source/type checks only. Prepare but do not execute dynamic acceptance tasks T007, T014, T021.
- **Owner after Architect static approval and passing exact-revision unit/source checks**: Run the guarded clean install, retained-data upgrade/preservation, rollback/retry/idempotency, concurrency/uniqueness, lifecycle/bulk, and public API/redirect-contract scenarios in `quickstart.md`; provide actual outputs for Architect review.

### Parallel Opportunities

- Within US2, T006 test preparation and T007 Owner procedure preparation may be drafted independently after T001–T005 contracts are fixed.
- Within US1, T013 reservation unit tests can be prepared once T009's interface is settled; T014 Owner procedure updates are independent documentation work.
- Within US3, T019 test preparation, T020 contract review, and T021 Owner procedure preparation touch distinct files and can proceed independently after reservation and API decisions are fixed.
- User stories themselves are not parallel: they share reservation and publication contracts in the approved plan.

## Implementation Strategy

### Dependency-first delivery

1. Implement and review US2 storage/backfill, including preservation evidence preparation.
2. Implement US1 generation, uniqueness, write lifecycle, and atomic publication history.
3. Implement US3 slug lookup and additive DTOs using the established owner/projection contracts.
4. Complete cross-cutting FR/SC and OpenAPI consistency review.
5. Codex runs only permitted isolated unit/source checks during IMPLEMENT. Owner dynamic checks remain pending until Architect static approval and successful exact-revision unit/source verification.

### Scope boundary

No new dependency or infrastructure, no ABS navigation or HTTP 301 implementation, no unrelated Commerce behavior changes, and no execution of database migrations or runtime acceptance checks are included.
