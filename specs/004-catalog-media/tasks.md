---
description: "Implementation and validation tasks for Catalog Media"
---

# Tasks: Catalog Media

**Input**: Approved design documents in `specs/004-catalog-media/` at PLAN SHA `ed487e4dd995cb2c98375992c8089bd4b650357d`.

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/media.md`, `quickstart.md`.

**Execution boundary**: During IMPLEMENT, Codex may execute only isolated unit tests and individually inspected static/source/document checks. Codex prepares integration, contract, provider and runtime acceptance checks but does not execute them. The Owner executes those dynamic checks in VALIDATE after Architect static review and required unit/source verification. No task authorizes changing ABS.

## Phase 1: Setup

**Purpose**: Establish exact runtime/provider evidence before selecting a public-asset classification mechanism.

- [x] T001 Confirm the host's configured Upload provider without exposing secret values, inspect Strapi and Upload 5.67.0 plus that provider's supported public/private URL behavior, and record the evidence and limits in `specs/004-catalog-media/research.md`; stop before media projection implementation if provider identity or public-access classification cannot be established.

## Phase 2: Foundational

**Purpose**: Implement and prove common enforcement and projection boundaries before completing individual user stories.

- [x] T002 Add isolated MIME classification and allowed-media validation unit cases for image, video, unsupported MIME, and missing Upload file metadata in `tests/unit/catalog-media-validation.test.ts`.
- [x] T003 Implement reusable authoritative Upload-file MIME validation in the existing `server/src/services/catalog-integrity.ts` and `server/src/services/catalog-mutation.ts` path; reject missing, unresolvable, or disallowed IDs without changing unrelated catalog fields.
- [x] T004 Implement a provider-aware public-asset classification seam in `server/src/services/public-catalog.ts` using only the verified mechanism from T001; private or unclassifiable assets must be omitted and the public projection must never call Strapi's private-file signing path.
- [x] T005 Add isolated unit coverage for public/private/unclassifiable file classification and assert that private files produce no URL or signed URL in `tests/unit/catalog-media-projection.test.ts`.

**Gate**: T001 must resolve provider identity and a supported, testable public-access mechanism. If it cannot, stop and report the blocker; do not substitute URL presence or a signed URL for publicness.

## Phase 3: User Story 1 - Add category and product images (Priority: P1)

**Goal**: Manage ordered category/product images in native Strapi Content Manager and expose only eligible public image data.

**Independent Test**: Owner assigns, reorders, saves, and republishes synthetic images on a category and product; verifies exact order, draft isolation, public metadata, empty arrays, and omission of inaccessible items through the public API.

### Unit tests (Codex may execute these isolated tests during IMPLEMENT)

- [x] T006 [US1] Add unit cases for category and product image-only MIME rules, ordered projection, empty `media: []`, unavailable item filtering, and allowlisted metadata in `tests/unit/catalog-media-projection.test.ts`.

### Implementation

- [x] T007 [US1] Add optional native multiple `media` fields with image-only `allowedTypes` to `server/src/content-types/category/schema.ts` and `server/src/content-types/product/schema.ts`, following `data-model.md` definitions for `Category.media` and `Product.media`.
- [x] T008 [US1] Apply the shared MIME guard to category and product media writes and reject video, audio, file, missing, or unresolved Upload references in `server/src/services/catalog-mutation.ts`, enforcing `data-model.md` constraints for `Category.media` and `Product.media`.
- [x] T009 [US1] Project category and product media as required ordered public arrays with the exact allowlisted item fields and nullable values defined by `data-model.md` `Category.media` and `Product.media` in `server/src/services/public-catalog.ts`; preserve native order and omit missing, private, or unclassifiable items.
- [x] T010 [US1] Prepare Owner-run native Content Manager, permissions, category/product save-order and Draft & Publish checks in `tests/integration/catalog-media.acceptance.md`; do not execute them during IMPLEMENT.

## Phase 4: User Story 2 - Add variant images and video (Priority: P2)

**Goal**: Manage one ordered, mixed variant image/video list and expose it only from the published variant snapshot.

**Independent Test**: Owner saves an image/video/image sequence on a synthetic variant, checks it after reopening and publication, and verifies the public API retains that order while rejecting draft-only changes.

### Unit tests (Codex may execute these isolated tests during IMPLEMENT)

- [x] T011 [US2] Add unit cases for variant image/video MIME acceptance, other MIME rejection, mixed order preservation, draft-source exclusion, and unavailable/private item omission in `tests/unit/catalog-media-projection.test.ts`.

### Implementation

- [x] T012 [US2] Add an optional native multiple `media` field with image and video `allowedTypes` to `server/src/content-types/variant/schema.ts`, following `data-model.md` constraints for `Variant.media`.
- [x] T013 [US2] Apply the shared MIME guard to variant media writes, accepting only image/video Upload MIME records and enforcing `data-model.md` constraints for `Variant.media` in `server/src/services/catalog-mutation.ts`.
- [x] T014 [US2] Project published variant media as a required ordered array with mixed image/video order and the `data-model.md` `Variant.media` public item fields in `server/src/services/public-catalog.ts`; omit missing, private, or unclassifiable items and do not sign private URLs.
- [x] T015 [US2] Prepare Owner-run variant Content Manager reorder, save/reopen, Draft/Publish/Discard/Unpublish and mixed-media public response checks in `tests/integration/catalog-media.acceptance.md`; do not execute them during IMPLEMENT.

## Phase 5: User Story 3 - Preserve catalog and collection behavior (Priority: P3)

**Goal**: Return required `media` arrays across public catalog objects while preserving established catalog, collection, commercial, and legacy-data behavior.

**Independent Test**: Owner validates category/product/variant responses and collection detail against updated OpenAPI, including legacy no-media entries, `[]`, filtering of private/unavailable files, and unchanged identity, membership, pagination, and commercial fields.

### Unit tests (Codex may execute these isolated tests during IMPLEMENT)

- [x] T016 [P] [US3] Add unit cases confirming required `media` arrays on category, product, variant and nested collection-product DTOs while preserving existing fields, pagination, eligibility, and collection membership in `tests/unit/public-catalog.test.ts` and `tests/unit/public-collections.test.ts`.

### Implementation and contracts

- [x] T017 [US3] Ensure category, product, variant and nested collection product projections always contain `media: []` when empty or fully filtered, and preserve existing catalog/collection eligibility and commercial fields in `server/src/services/public-catalog.ts`.
- [x] T018 [P] [US3] Update canonical Category, Product, and Variant media schemas, required property lists, public item schemas, and examples in `specs/001-commerce-catalog/contracts/openapi.yaml` to match `contracts/media.md`.
- [x] T019 [P] [US3] Update collection detail Product schema references/examples and document always-present nested media behavior in `specs/003-product-collections/contracts/openapi.yaml` without adding media to collection-list items.
- [x] T020 [P] [US3] Update public Catalog API documentation and compatibility notes for required media arrays, public-only URLs, omission rules, and strict consumer schema changes in `README.md`.
- [x] T021 [US3] Prepare Owner-run legacy-data retention, collection membership, default route contract, provider public/private behavior, unavailable/deleted file, direct supported write MIME enforcement, and no-signed-private-URL acceptance checks in `tests/integration/catalog-media.acceptance.md`; do not execute them during IMPLEMENT.

## Phase 6: Polish and cross-cutting checks

**Purpose**: Complete authorized unit/source verification and hand off dynamic checks.

- [x] T022 Run only the focused isolated unit tests in `tests/unit/catalog-media-validation.test.ts`, `tests/unit/catalog-media-projection.test.ts`, `tests/unit/catalog-integrity.test.ts`, `tests/unit/public-catalog.test.ts`, and `tests/unit/public-collections.test.ts`; record exact commands and results for the IMPLEMENT SHA in the delivery report.
- [x] T023 Inspect and run only individually selected non-runtime source/document checks for `server/src/content-types/`, `server/src/services/`, `specs/001-commerce-catalog/contracts/openapi.yaml`, `specs/003-product-collections/contracts/openapi.yaml`, and `README.md`; ensure no aggregate command invokes builds, integration tests, services, or databases, and record exact commands/results.
- [x] T024 Review the full diff against `specs/004-catalog-media/quickstart.md`; leave all acceptance/runtime scenarios prepared but unexecuted for Owner VALIDATE.

## Dependencies and execution order

### Phase dependencies

- Setup T001 is a gate for public media projection design and implementation.
- Foundational T002–T005 establish shared MIME and public-access handling; story work depends on T001, T003, and T004. T002/T005 can be prepared in parallel with T001 because they test policy boundaries, but implementation must not assert provider-specific behavior before T001 resolves.
- US1 depends on foundational validation/projection boundaries. US2 reuses those same boundaries and may proceed after US1 schema work only if edits to shared files are serialized.
- US3 depends on US1 and US2 projections because it verifies all public DTOs and collection nesting.
- T022–T024 depend on all implementation and test preparation tasks. T022/T023 are Codex-permitted checks; T024 prepares Owner handoff and does not execute dynamic validation.

### Story dependencies

- **US1 (P1)**: after T001, T003, and T004; independently delivers category/product media.
- **US2 (P2)**: after T001, T003, and T004; reuses shared validation and projection; shared source files `catalog-mutation.ts` and `public-catalog.ts` require serialized edits with US1.
- **US3 (P3)**: after US1 and US2; updates canonical API contracts and validates unchanged collection behavior.

### Parallel opportunities

- T002 and T005 can be prepared alongside the read-only T001 provider investigation; changes to the same test file must be serialized.
- Category and product schema edits within T007 are independent only if handled by separate contributors; T007 is one bounded task to avoid shared review fragmentation.
- T018, T019, and T020 touch distinct files and can proceed in parallel after the API projection shape is fixed by the approved contract.
- Owner dynamic scenarios cannot run in parallel against a shared mutable DEV instance; use isolated synthetic records and the existing guards.

## Prepared dynamic checks and execution ownership

| Check | Preparation task | Executor | Stage |
|---|---|---|---|
| Exact Strapi 5.67.0 and configured provider public/private mechanism | T001 | Codex source research; Owner supplies/validates environment identity if not in non-secret project config | IMPLEMENT preparation / VALIDATE confirmation |
| Content Manager type, permission, order and save/reopen | T010 | Owner | VALIDATE only |
| D&P add/remove/reorder, publish/discard/unpublish isolation | T010, T015 | Owner | VALIDATE only |
| Required arrays, empty lists, public metadata, order and no signed private URLs | T010, T015, T021 | Owner | VALIDATE only |
| Legacy data, collection behavior, deleted/unavailable files and direct write MIME rejection | T021 | Owner | VALIDATE only |

## Implementation strategy

1. Complete provider evidence gate and shared MIME/public-access handling.
2. Deliver P1 category/product images as the first increment.
3. Add variant mixed image/video support using shared boundaries.
4. Update canonical contracts and docs, then verify cross-story compatibility.
5. Codex runs only isolated unit and permitted static/source checks. Architect independently reviews the exact remote IMPLEMENT SHA. After that gate, Owner executes prepared dynamic checks on VALIDATE. No deployment or runtime validation is implied by task completion.
