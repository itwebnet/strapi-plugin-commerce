---
description: "Dependency-ordered implementation and validation tasks for Universal Commerce Catalog"
---

# Tasks: Universal Commerce Catalog

**Input**: Design documents from `specs/001-commerce-catalog/`

**Prerequisites**: Approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, and Constitution v1.0.0; approved PLAN commit `61376863ec165d5e12061ee87f7db854fa68e90b`.

**Scope**: This file plans IMPLEMENT work and the later Owner VALIDATE stage. The current TASKS delivery creates no implementation and runs no tests. Owner-run checks below are preparation tasks only until the separate validation gate.

## Phase 1: Setup

**Purpose**: Establish the SDK plugin package and planned source/test structure from PLAN.

- [X] T001 Pin Strapi 5.67.0, `@strapi/sdk-plugin` 6.1.1, TypeScript 5.9.3 and Node 22-compatible package metadata, SDK scripts/exports, package/plugin identity and MIT license metadata, TypeScript configuration and lockfile in `package.json`, `package-lock.json` and `tsconfig.json`.
- [X] T002 [P] Create the SDK server/admin entry points and planned plugin source/test directories in `server/src/index.ts`, `server/src/register.ts`, `admin/src/index.ts`, and `tests/unit/`.
- [X] T003 [P] Prepare synthetic two-category fixtures and shared unit-test helpers in `tests/unit/fixtures/catalog.ts` and `tests/unit/helpers/catalog.ts`.

## Phase 2: Foundational

**Purpose**: Register the complete native relationship schema without unresolved targets, then implement the shared model rules and mutation boundary used by all stories. A partial implementation is not authorized for runtime use; unfinished UID handlers must fail closed, not bypass validation.

- [X] T004 [P] Define Category collection type, native Draft & Publish, bidirectional products relation and read-only inverse Content Manager metadata in `server/src/content-types/category/schema.ts`; cite `data-model.md`: `Category.documentId`, `Category.name`, `Category.attributes`, `Category.products`, and `Category.publication metadata`.
- [X] T005 [P] Define the immediately effective, non-D&P AttributeDefinition collection type and category relation in `server/src/content-types/attribute-definition/schema.ts`; cite `data-model.md`: `AttributeDefinition.documentId`, `AttributeDefinition.category`, `AttributeDefinition.key`, `AttributeDefinition.level`, `AttributeDefinition.valueType`, and `AttributeDefinition.required`.
- [X] T006 [P] Define Product collection type, category parent selector, read-only inverse variants and native Draft & Publish metadata in `server/src/content-types/product/schema.ts`; cite `data-model.md`: `Product.documentId`, `Product.category`, `Product.name`, `Product.attributes`, `Product.variants`, and `Product.publication metadata`.
- [X] T007 [P] Define Variant collection type, product parent selector, commercial fields and native Draft & Publish metadata in `server/src/content-types/variant/schema.ts`; cite `data-model.md`: `Variant.documentId`, `Variant.product`, `Variant.sku`, `Variant.attributes`, `Variant.priceAmount`, `Variant.currency`, `Variant.stock`, and `Variant.publication metadata`.
- [X] T008 Register all four collection types and UIDs through the SDK server entry together in `server/src/content-types/index.ts` and `server/src/index.ts`.
- [X] T009 [P] Implement typed attribute-map validation and candidate-definition checks in `server/src/services/attribute-validation.ts`; cite `data-model.md`: `AttributeDefinition.key`, `AttributeDefinition.level`, `AttributeDefinition.valueType`, `AttributeDefinition.required`, `Category.attributes`, `Product.attributes`, and `Variant.attributes`.
- [X] T010 [P] Implement exact price/pair, ISO 4217, stock and SKU value validators in `server/src/services/commercial-validation.ts` and bundle the current versioned ISO 4217 alphabetic-code reference with SIX source/date/provenance in `server/src/data/iso-4217.json`; cite `data-model.md`: `Variant.sku`, `Variant.priceAmount`, `Variant.currency`, and `Variant.stock`.
- [X] T011 Implement isolated unit coverage for type rules, requiredness, unsafe/unknown keys, no coercion, decimal preservation, missing/present price pair, currency membership, stock range/integer rules and SKU format in `tests/unit/attribute-validation.test.ts` and `tests/unit/commercial-validation.test.ts`.
- [X] T012 Implement logical-parent resolution, native relation commands and prospective graph integrity in `server/src/services/catalog-integrity.ts`, including physical/logical identity resolution, conflicting targets, harmless inverse echoes, retained draft anchors and affected snapshots; cite `data-model.md`: `Product.category`, `Product.variants`, `Variant.product`, `Category.products`, and `AttributeDefinition.category`.
- [X] T013 Implement isolated unit coverage for relation commands, inverse edits, retained parents, delete/reparent decisions and definition changes in `tests/unit/catalog-integrity.test.ts`.
- [X] T014 [P] Implement the PostgreSQL transaction/advisory-lock helper in `server/src/services/catalog-transaction.ts` using the exact PLAN lock pair, shared/exclusive mode, same connection, READ COMMITTED, lock-before-validation, outermost lifetime and full guarded-operation savepoint for existing transactions.
- [X] T015 Prepare actual Owner-run PostgreSQL lock/rollback/concurrency harness and documented guarded invocation in `tests/integration/postgres/catalog-transaction.acceptance.ts` and `tests/integration/postgres/catalog-transaction.acceptance.md`; cover the caught nested postcondition failure and outermost lock lifetime, using independent connections where required. Do not execute it.
- [X] T016 Register the single UID-scoped Document Service mutation boundary in `server/src/register.ts` and `server/src/services/catalog-mutation.ts` with prevalidation, native operation and affected postconditions inside the T014 transaction/savepoint. Route all approved lifecycle actions through it; incomplete story handlers must fail closed until implemented, with no bypass for registered UIDs.

## Phase 3: User Story 1 - Set up a varied catalog (Priority: P1) — MVP

**Goal**: Install the plugin in a clean Strapi 5 host and manage two different categories and their category attributes without host-specific code.

**Independent Test**: Owner installs the local package in a clean supported host, opens standard Content Manager, and saves two synthetic categories with distinct category-level definitions and values. This scenario is independently observable on the completed implementation after the stage gates; no intermediate runtime execution is authorized.

### Implementation

- [X] T017 [US1] Implement Category and AttributeDefinition lifecycle validation and connect their handlers to T016 in `server/src/services/category-service.ts`, `server/src/services/attribute-definition-service.ts` and `server/src/services/catalog-mutation.ts`: category name/attributes and completeness, immediate definition effectiveness, tuple uniqueness under the exclusive lock, retained anchors, all affected draft/published values, invalidating edits/deletes and native category publish/unpublish/discard/clone/delete. Cite `data-model.md`: `Category.name`, `Category.attributes`, `Category.products`, `Category.publication metadata`, `AttributeDefinition.category`, `AttributeDefinition.key`, `AttributeDefinition.level`, `AttributeDefinition.valueType`, and `AttributeDefinition.required`.
- [X] T018 [US1] Add isolated tests for category completeness/lifecycle, definition uniqueness/edits, requiredness transition and retained category anchors in `tests/unit/category-attributes.test.ts`.
- [X] T019 [US1] Prepare Owner clean-host package installation, exact version/READ COMMITTED checks, standard Content Manager and two-category acceptance steps with actual commands and source/package identity fields in `tests/integration/clean-host-install.acceptance.md`; no build, install or host execution for this acceptance task.

## Phase 4: User Story 2 - Describe products, variants, and commercial data (Priority: P2)

**Goal**: Manage category-scoped product and variant attributes, unique SKUs, exact prices, currencies, integer stock, and safe publication.

**Independent Test**: Owner creates products in both categories, saves multiple valid variants, confirms commercial values, then verifies invalid submissions are rejected with stored values unchanged and incomplete entries cannot publish.

### Implementation

- [X] T020 [US2] Enforce merged draft validation, unique logical SKU ownership across both snapshots under the exclusive lock, exact commercial values, required configured attributes and native field/reason errors in `server/src/services/variant-service.ts`; cite `data-model.md`: `Variant.documentId`, `Variant.sku`, `Variant.attributes`, `Variant.priceAmount`, `Variant.currency`, and `Variant.stock`.
- [X] T021 [US2] Enforce product/category/variant relationship validation, product name and configured attributes, complete-stored-variant publication prerequisites and preservation of the last complete variant of any retained published product in `server/src/services/product-service.ts`; cite `data-model.md`: `Product.category`, `Product.name`, `Product.attributes`, `Product.variants`, and `Variant.product`.
- [X] T022 [US2] Complete and connect Product/Variant handlers to the T016 shared boundary in `server/src/services/catalog-mutation.ts` and `server/src/register.ts`; cover create/update, publish/unpublish, discard, clone, delete, status-bearing updates, authorized native save-and-publish, native bulk transaction rollback, parent republish and postcondition checks across all affected snapshots. Reject direct published-status create, invalid discard/reparent/delete and removal or clearing of the last complete stored variant as defined in `data-model.md Category.publication metadata`, `Product.publication metadata`, `Variant.publication metadata` and `contracts/administration.md`. No unfinished UID or lifecycle bypass remains.
- [X] T023 [US2] Add isolated unit tests for publication completeness, SKU snapshot ownership, commercial errors, definition/value candidate decisions and affected-graph invariants in `tests/unit/variant-lifecycle.test.ts` and `tests/unit/publication-rules.test.ts`.
- [X] T024 [US2] Prepare runnable Owner native Content Manager/RBAC and PostgreSQL checks and native-route payloads in `tests/integration/catalog-management.acceptance.ts` and `tests/integration/catalog-management.acceptance.md`; cover every applicable quickstart lifecycle/bulk action, retained anchors/relations, concurrent SKU/definition/relation races (reuse T015), exact decimal round trips and unchanged state on denial/rejection. Record manual UI steps where needed; do not execute the checks.

## Phase 5: User Story 3 - Share reliable catalog data publicly (Priority: P3)

**Goal**: Expose only eligible published catalog data through the documented read-only public API and deny unauthorized management.

**Independent Test**: Owner verifies list/detail DTOs and empty/404 behavior, hidden-chain exclusion, zero-stock unavailable status, and anonymous/end-user/read-only-admin write denials.

### Implementation

- [X] T025 [US3] Implement coherent published-only multi-query reads under T014 shared lock, one published-chain eligibility predicate, explicit allowlist DTO projection and model-appropriate Strapi output sanitization in `server/src/services/public-catalog.ts`; cite `data-model.md`: `Category.documentId`, `Category.name`, `Category.attributes`, `Product.documentId`, `Product.name`, `Product.attributes`, `Product.category`, `Variant.documentId`, `Variant.product`, `Variant.sku`, `Variant.attributes`, `Variant.priceAmount`, `Variant.currency`, and `Variant.stock`.
- [X] T026 [P] [US3] Implement the three anonymous GET-only public catalog routes and controllers for category list, product list and product detail in `server/src/routes/catalog.ts` and `server/src/controllers/catalog.ts` to match `contracts/openapi.yaml` without any generic CRUD or definition API.
- [X] T027 [US3] Enforce the pagination/query allowlists, eligibility before fixed-order pagination/hasMore, generic hidden/unknown detail 404 and safe public error envelopes including unavailable reads in `server/src/controllers/catalog.ts`, matching `contracts/openapi.yaml`.
- [X] T028 [P] [US3] Preserve native per-action Content Manager RBAC, prevent generic content API/definition exposure, and disable commerce GraphQL Shadow CRUD for all four UIDs before schema generation when the optional host plugin is present in `server/src/register.ts`, following `contracts/administration.md`; no GraphQL dependency.
- [X] T029 [US3] Add isolated unit tests for chain eligibility, product omission, zero-stock availability, pagination/query decisions and public DTO non-disclosure in `tests/unit/public-catalog.test.ts`.
- [X] T030 [US3] Prepare runnable Owner HTTP/public-contract harness and documented invocation in `tests/integration/public-catalog.acceptance.ts` and `tests/integration/public-catalog.acceptance.md` for every OpenAPI operation, empty/hidden/invalid query/error cases, zero stock, parent republish, draft non-disclosure, concurrent public read/write and anonymous/authenticated/insufficient-admin denials (reuse T015/T024 where applicable); inspect generated commerce GraphQL exposure if the host has the optional plugin. Do not execute it.

## Phase 6: Cross-Cutting Delivery and Review Gates

**Purpose**: Complete cross-story docs and preserve the required role boundaries and evidence sequence.

- [X] T031 Update installation, pinned validation target, public API and local validation documentation for the implemented plugin in `README.md` and `specs/001-commerce-catalog/quickstart.md`; do not claim unvalidated compatibility.
- [X] T032 Prepare the final Owner-run non-unit contract and E2E commands for `contracts/openapi.yaml` and the complete synthetic quickstart flow in `tests/integration/contract-and-e2e.acceptance.md`, invoking the runnable T015/T024/T030 harnesses and T019 manual/setup steps without duplicating them. Include source/SHA (supplied by Architect after exact-SHA review), host/database/artifact guards, test isolation and actual sanitized output capture fields; do not execute them as Codex.
- [X] T033 Implement isolated compiled-TypeScript Node test runner and source typecheck scripts configured in `package.json` and `tests/unit/tsconfig.json` for the T011/T013/T018/T023/T029 suites; verify selection and script hooks exclude Strapi boot, PostgreSQL, containers, HTTP services, network and deployed runtime. Keep Owner-only commands separate.
- [X] T034 Run permitted source-only checks and isolated unit tests for the exact implementation tree, inspect full diff; update the completed implementation task markers in `specs/001-commerce-catalog/tasks.md` before the delivery commit, commit/push and verify actual remote SHA and clean local tree, ensure pre-commit evidence corresponds to the committed source tree, and record executed versus pending evidence with the final full source SHA in Issue #2. Do not execute non-unit checks.
- [X] T035 **Architect-owned gate**: independently review the exact remote implementation, resolve required findings and obtain passing affected unit/source evidence before asking Owner to approve VALIDATE; record outcome in Issue #2 and `specs/001-commerce-catalog/tasks.md`. Codex stops after T034 and leaves this item open.
- [X] T036 **Owner dynamic gate**: only after T035 and explicit Owner approval, Owner executes guarded PostgreSQL, integration, non-unit contract/regression, HTTP/admin and E2E acceptance checks and returns actual output for Architect evaluation and Owner acceptance; record outcome in Issue #2 and `specs/001-commerce-catalog/tasks.md`. Preparation alone cannot complete this item.

## Traceability

| Requirement | Planned tasks |
| --- | --- |
| FR-001 | T001–T008, T019, T031–T032 |
| FR-002 | T004–T008, T012, T014–T017, T020–T024, T028 |
| FR-003 | T004–T009, T017–T019, T020–T024 |
| FR-004 | T007, T010–T011, T014–T016, T020, T022–T024 |
| FR-005 | T007, T010–T011, T020, T023–T024 |
| FR-006 | T009–T018, T020–T024 |
| FR-007 | T004–T008, T016–T018, T022–T024, T025, T029–T030 |
| FR-008 | T025–T027, T029–T032 |
| FR-009 | T028, T024, T030 |
| FR-010 | T014, T022, T025–T030 |
| FR-011 | T009–T013, T016–T018, T020–T024, T027, T029 |
| FR-012 | T012–T018, T020–T024 |
| FR-013 | T025–T027, T029–T030 |
| FR-014 | T004–T008, T014–T018, T020–T024, T030 |
| FR-015 | T014, T022–T025, T029–T030 |
| FR-016 | T005, T009, T012–T018, T020–T024 |
| SC-001 | T001–T008, T019, T024, T031–T032 |
| SC-002 | T017–T024 |
| SC-003 | T020–T022, T025–T027, T030, T032 |
| SC-004 | T009–T018, T020–T024 |
| SC-005 | T014–T015, T022–T025, T029–T030 |
| SC-006 | T024, T028, T030 |
| SC-007 | T012–T018, T020–T024 |
| SC-008 | T004–T008, T016–T018, T020–T025, T030 |

**T034/T035 evidence**: Architect static review and Owner source-only checks passed for implementation SHA `57776ea9f724c9ea0808f2da43a499ba8ae655b9` (Issue #2). The Owner's guarded command confirmed typecheck, isolated unit tests, acceptance harness compilation, diff check and clean worktree. This task-status-only update leaves implementation and test sources unchanged. At that checkpoint, T036 was pending explicit Owner approval and dynamic evidence.

**T036 runtime finding**: the native JSON editor submitted a serialized object in a Category update, which the mutation boundary rejected with HTTP 400 `ATTRIBUTE_VALUE_INVALID`. Reopen T034/T035 for the targeted representation-decoding correction, isolated regression and exact-SHA review before retrying Owner runtime acceptance.

**T034/T035 re-review**: Owner's guarded source-only checks (typecheck, isolated units, acceptance compilation, diff and clean checkout) passed at correction SHA `6e26a2b9a2b8628c7f90677c978f7f14a8bfb742`. Architect re-reviewed the exact six-file correction; no required static findings remain. At that checkpoint, the corrective package and runtime re-test were pending. T036 resumes within the approved disposable-host scope after package replacement, not from preparation alone.

**T036 acceptance (2026-12-21)**: Owner accepted Feature 001 after Architect evaluation of the guarded dynamic evidence at SHA `281d7d9027edd9b0400b23314144b288efd6f529`. The runtime implementation is the reviewed correction `6e26a2b9a2b8628c7f90677c978f7f14a8bfb742`; the installed local Commerce 0.1.0 artifact SHA-256 is `bb764305f100f4653bcfc4a46e6074f712e3d3edcf7386483a744190b1f4c72d`. Node.js 22.23.4, SDK 6.1.1, TypeScript 5.9.3, Strapi 5.67.0 and disposable PostgreSQL 17 (READ COMMITTED). Clean-host installation, two-category E2E catalog, public API/pagination, native management/RBAC, PostgreSQL transaction/race acceptance, additional validation and final lifecycle acceptance passed; temporary synthetic records were removed and baseline public data was preserved. SC-001–SC-008 accepted. Evidence and limits: Issue #2, including comments #7905360644, #7905391318, #7905463622 and #7905516290. Optional GraphQL integration was not dynamically exercised; the host dependency audit (27 moderate and 6 high advisories) requires assessment before release/exposure. This acceptance does not authorize merge, npm publication, deployment or any change to ABS.

## Dependencies & Execution Order

### Phase dependencies

- Setup T001–T003 precedes all implementation. T002 and T003 can run independently after package paths are agreed; T001 is prerequisite for package build work.
- Foundational T004–T016 follows setup. T004–T007 may proceed in parallel; T008 requires all four so native bidirectional targets exist. T009/T010 can be developed independently; T011 depends on both validators. T012 depends on model/attribute semantics; T013 follows T012. Independent T014 precedes T015 and T016; T016 requires T008, T009, T010, T012 and T014.
- US1 follows the foundational model, validation, integrity and transaction boundary. T017 requires T016 and completes Category/AttributeDefinition handlers; T018 follows T017; T019 prepares acceptance. The other registered UIDs cannot bypass T016 while their handlers are unfinished.
- US2 follows US1. T020/T021 depend on registered models and foundational services; T022 completes the US2 handlers within T016; T023 follows corresponding behavior; T024 prepares Owner checks using scenarios and T015.
- US3 follows US2's models, lifecycle rules and shared transaction boundary. T025 precedes routes; T026/T028 can proceed independently after T022/T025; T027 follows T026; T029 covers final behavior; T030 prepares Owner checks.
- Phase 6 follows all three stories. T031/T032/T033 follow their implemented interfaces; T032 requires the T015/T019/T024/T030 preparations; T034 follows implementation, all verification preparation and isolated unit suite setup. T035 is the Architect Review gate; T036 is the Owner VALIDATE gate and cannot begin before Architect approval, passing exact-SHA unit/source evidence and explicit Owner approval.

### User story dependencies

- **US1 (P1)**: after Foundational; no other story dependency. Suggested logical MVP.
- **US2 (P2)**: after US1 attribute-definition handlers and Foundational integrity/transaction work.
- **US3 (P3)**: after US2 models and publication/eligibility behavior.

## Parallel opportunities

- T004–T007, T009/T010 may proceed in parallel after their prerequisites because they target separate files.
- T002/T003, T012/T014, T026/T028 and independent test-preparation files can proceed in parallel after their stated prerequisites.
- Do not parallelize tasks that edit the same file, and do not start a later story before its listed model/service dependencies are complete.

## Independent test criteria per story

- **US1**: Clean Strapi 5 host installs the local package; standard Content Manager manages two synthetic categories with different configured category attributes, without category-specific host code.
- **US2**: Both categories contain valid products/variants; each complete variant retains unique SKU, exact price/currency and integer stock; invalid writes leave prior valid values unchanged; incomplete publication is rejected.
- **US3**: Public list/detail expose only eligible DTOs; hidden or invalid chains stay hidden; public zero stock is marked unavailable; anonymous and insufficiently authorized callers cannot mutate catalog data.

## Implementation strategy

Implement the shared schema/guard first, then US1, US2 and US3 in dependency order
within the single approved IMPLEMENT stage. US1 is the smallest logical user
scenario, not an independently authorized release or runtime validation gate.
All three stories and executable Owner-check preparation are in the approved
scope. Codex may run isolated unit/source checks only and must stop after T034.
Do not start a new SDD stage between user stories. Architect Review is static;
Owner VALIDATE covers prepared non-unit PostgreSQL, integration, contract,
HTTP/admin and E2E checks only after the required gates.

## Final stage gates

- Architect independently reviews the exact delivered remote revision and records blocking defects, required corrections and optional improvements separately. No stage is approved by task completion alone.
- After required corrections and applicable unit/source evidence, Owner approval is required before advancing to the next development stage.
- Owner VALIDATE is a separate later stage. It requires Architect static approval and successful required unit/source verification bound to the same full SHA. Dynamic checks remain pending until Owner returns actual outputs; no implementation or validation task is marked complete by preparation alone.
