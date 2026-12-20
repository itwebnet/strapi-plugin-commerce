---
description: "Dependency-ordered implementation and validation tasks for Universal Commerce Catalog"
---

# Tasks: Universal Commerce Catalog

**Input**: Design documents from `specs/001-commerce-catalog/`

**Prerequisites**: Approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, and Constitution v1.0.0.

**Scope**: This file plans IMPLEMENT work and the later Owner VALIDATE stage. The current TASKS delivery creates no implementation and runs no tests. Owner-run checks below are preparation tasks only.

## Phase 1: Setup

**Purpose**: Establish the SDK plugin package and planned source/test structure from PLAN.

- [ ] T001 Pin Strapi 5.67.0, `@strapi/sdk-plugin` 6.1.1, TypeScript 5.9.3 and Node 22-compatible package metadata, SDK scripts/exports, and lockfile in `package.json` and `package-lock.json`.
- [ ] T002 [P] Create the SDK server/admin entry points and planned plugin source/test directories in `server/src/index.ts`, `server/src/register.ts`, `admin/src/index.ts`, and `tests/unit/`.
- [ ] T003 [P] Prepare synthetic two-category fixtures and shared unit-test helpers in `tests/unit/fixtures/catalog.ts` and `tests/unit/helpers/catalog.ts`.

## Phase 2: Foundational

**Purpose**: Implement and unit-verify the shared catalog primitives before story-specific APIs and lifecycle behavior.

- [ ] T004 Implement typed attribute-map validation and candidate-definition checks in `server/src/services/attribute-validation.ts`; cite `data-model.md AttributeDefinition.key`, `AttributeDefinition.level`, `AttributeDefinition.valueType`, `AttributeDefinition.required`, `Category.attributes`, `Product.attributes`, and `Variant.attributes`.
- [ ] T005 [P] Implement exact price, ISO 4217, stock, and SKU value validators in `server/src/services/commercial-validation.ts`; cite `data-model.md Variant.sku`, `Variant.priceAmount`, `Variant.currency`, and `Variant.stock`.
- [ ] T006 Implement isolated unit coverage for type rules, requiredness, unsafe/unknown keys, no coercion, decimal preservation, currency membership, stock range/integer rules, and SKU format in `tests/unit/attribute-validation.test.ts` and `tests/unit/commercial-validation.test.ts`.
- [ ] T007 Implement logical-parent resolution, relationship integrity, and prospective graph decisions in `server/src/services/catalog-integrity.ts`; cite `data-model.md Product.category`, `Product.variants`, `Variant.product`, `Category.products`, and `AttributeDefinition.category`.
- [ ] T008 [P] Implement isolated unit coverage for relation commands, inverse edits, retained parents, delete/reparent decisions, and definition changes in `tests/unit/catalog-integrity.test.ts`.
- [ ] T009 Implement the PostgreSQL transaction/advisory-lock helper and transaction/savepoint boundary in `server/src/services/catalog-transaction.ts`, using the approved PLAN lock protocol and shared connection.
- [ ] T010 Prepare Owner-run PostgreSQL lock, rollback, nested-transaction, and concurrent-mutation checks with guarded commands and sanitized evidence fields in `tests/integration/postgres/catalog-transaction.acceptance.md`.

## Phase 3: User Story 1 - Set up a varied catalog (Priority: P1) — MVP

**Goal**: Install the plugin in a clean Strapi 5 host and manage two different categories and their category attributes without host-specific code.

**Independent Test**: Owner installs the local package in a clean supported host, opens standard Content Manager, and saves two synthetic categories with distinct category-level definitions and values.

### Implementation

- [ ] T011 [P] [US1] Define the Category collection type, native Draft & Publish, bidirectional products relation, and Content Manager metadata in `server/src/content-types/category/schema.ts`; cite `data-model.md Category.name`, `Category.attributes`, `Category.products`, and `Category.publication metadata`.
- [ ] T012 [P] [US1] Define the AttributeDefinition collection type and category relation in `server/src/content-types/attribute-definition/schema.ts`; cite `data-model.md AttributeDefinition.category`, `AttributeDefinition.key`, `AttributeDefinition.level`, `AttributeDefinition.valueType`, and `AttributeDefinition.required`.
- [ ] T013 [US1] Register Category and AttributeDefinition schemas and UIDs through the SDK server entry in `server/src/content-types/index.ts` and `server/src/index.ts`.
- [ ] T014 [US1] Enforce category-definition uniqueness, retained draft anchors, typed category values, and rejection of definition changes invalidating stored values in `server/src/services/attribute-definition-service.ts`; cite `data-model.md AttributeDefinition.category`, `AttributeDefinition.key`, `AttributeDefinition.level`, `AttributeDefinition.valueType`, `AttributeDefinition.required`, and `Category.attributes`.
- [ ] T015 [US1] Add isolated tests for category values, definition uniqueness/edits, requiredness transition, and retained category anchors in `tests/unit/category-attributes.test.ts`.
- [ ] T016 [US1] Prepare Owner clean-host installation, Content Manager, and two-category acceptance steps with the exact eventual source/package identity fields in `tests/integration/clean-host-install.acceptance.md`.

## Phase 4: User Story 2 - Describe products, variants, and commercial data (Priority: P2)

**Goal**: Manage category-scoped product and variant attributes, unique SKUs, exact prices, currencies, integer stock, and safe publication.

**Independent Test**: Owner creates products in both categories, saves multiple valid variants, confirms commercial values, then verifies invalid submissions are rejected with stored values unchanged and incomplete entries cannot publish.

### Implementation

- [ ] T017 [P] [US2] Define Product collection type, category parent selector, read-only inverse variants, and native Draft & Publish metadata in `server/src/content-types/product/schema.ts`; cite `data-model.md Product.category`, `Product.name`, `Product.attributes`, `Product.variants`, and `Product.publication metadata`.
- [ ] T018 [P] [US2] Define Variant collection type, product parent selector, commercial fields, and native Draft & Publish metadata in `server/src/content-types/variant/schema.ts`; cite `data-model.md Variant.product`, `Variant.sku`, `Variant.attributes`, `Variant.priceAmount`, `Variant.currency`, `Variant.stock`, and `Variant.publication metadata`.
- [ ] T019 [US2] Register Product and Variant schemas and UIDs through the SDK server entry in `server/src/content-types/index.ts` and `server/src/index.ts`.
- [ ] T020 [US2] Enforce merged draft validation, unique logical SKU ownership across snapshots, exact commercial values, required configured attributes, and stable field/reason errors in `server/src/services/variant-service.ts`; cite `data-model.md Variant.sku`, `Variant.attributes`, `Variant.priceAmount`, `Variant.currency`, and `Variant.stock`.
- [ ] T021 [US2] Enforce product/category/variant relationship validation and complete-stored-variant publication prerequisites in `server/src/services/product-service.ts`; cite `data-model.md Product.category`, `Product.name`, `Product.attributes`, `Product.variants`, and `Variant.product`.
- [ ] T022 [US2] Guard create, update, publish, unpublish, discard, clone, delete, status-bearing updates, and enabled native bulk lifecycle operations within the shared transaction boundary in `server/src/register.ts`; cite `data-model.md Category.publication metadata`, `Product.publication metadata`, and `Variant.publication metadata`.
- [ ] T023 [US2] Add isolated unit tests for publication completeness, SKU snapshot ownership, commercial errors, and definition/value candidate decisions in `tests/unit/variant-lifecycle.test.ts` and `tests/unit/publication-rules.test.ts`.
- [ ] T024 [US2] Prepare Owner-run native Content Manager/RBAC and PostgreSQL acceptance scenarios for publication lifecycle, bulk rollback, definition edits, relationship/deletion integrity, concurrent SKU races, and exact decimal round trips in `tests/integration/catalog-management.acceptance.md`.

## Phase 5: User Story 3 - Share reliable catalog data publicly (Priority: P3)

**Goal**: Expose only eligible published catalog data through the documented read-only public API and deny unauthorized management.

**Independent Test**: Owner verifies list/detail DTOs and empty/404 behavior, hidden-chain exclusion, zero-stock unavailable status, and anonymous/end-user/read-only-admin write denials.

### Implementation

- [ ] T025 Implement shared published-chain eligibility and explicit allowlist DTO projection in `server/src/services/public-catalog.ts`; cite `data-model.md Category.name`, `Category.attributes`, `Product.name`, `Product.attributes`, `Product.category`, `Variant.product`, `Variant.sku`, `Variant.attributes`, `Variant.priceAmount`, `Variant.currency`, and `Variant.stock`.
- [ ] T026 [P] [US3] Implement GET-only public catalog routes and controllers for category list, product list, and product detail in `server/src/routes/catalog.ts` and `server/src/controllers/catalog.ts` to match `contracts/openapi.yaml`.
- [ ] T027 [US3] Enforce pagination/query allowlists, generic hidden/unknown detail 404, and public error envelopes in `server/src/controllers/catalog.ts` to match `contracts/openapi.yaml`.
- [ ] T028 [US3] Configure native per-action Content Manager RBAC, prevent generic content API mutation exposure, and disable commerce GraphQL Shadow CRUD when the optional host plugin is present in `server/src/register.ts`, following `contracts/administration.md`.
- [ ] T029 [US3] Add isolated unit tests for chain eligibility, product omission, zero-stock availability, pagination decisions, and public DTO non-disclosure in `tests/unit/public-catalog.test.ts`.
- [ ] T030 [US3] Prepare Owner-run public contract, HTTP/E2E, hidden-data, zero-stock, and anonymous/authenticated unauthorized-operation scenarios in `tests/integration/public-catalog.acceptance.md`.

## Phase 6: Cross-Cutting Delivery and Review Gates

**Purpose**: Complete cross-story docs and preserve the required role boundaries and evidence sequence.

- [ ] T031 Update installation, supported-version, public API, and local validation documentation for the implemented plugin in `README.md` and `specs/001-commerce-catalog/quickstart.md`.
- [ ] T032 Prepare Owner-run non-unit contract and E2E commands for `contracts/openapi.yaml` and the synthetic quickstart flow in `tests/integration/contract-and-e2e.acceptance.md`; include source/SHA guards and actual output capture fields, but do not execute the checks as Codex.
- [ ] T033 Implement the required isolated unit suite for validators, SKU ownership, graph/lifecycle decisions, eligibility, and DTO projection in `tests/unit/` and keep each test independent of Strapi, PostgreSQL, containers, HTTP services, and deployed runtime.
- [ ] T034 Run permitted source-only checks and isolated unit tests for the exact implementation tree, inspect full diff, and record executed versus pending evidence in `specs/001-commerce-catalog/quickstart.md`.
- [ ] T035 Deliver the bounded implementation revision and exact SHA for independent Architect Review; resolve required findings and repeat affected unit/source checks before Owner approval to advance in `specs/001-commerce-catalog/quickstart.md`.
- [ ] T036 After Architect static approval and passing required unit/source checks for the exact SHA, have Owner execute guarded PostgreSQL, integration, non-unit contract/regression, HTTP/admin and E2E acceptance checks and return actual output for Architect evaluation in `specs/001-commerce-catalog/quickstart.md`.

## Traceability

| Requirement | Planned tasks |
| --- | --- |
| FR-001 | T001–T003, T013, T016, T031 |
| FR-002 | T011–T014, T017–T022, T024, T028 |
| FR-003 | T004, T011–T015, T020, T023 |
| FR-004 | T005, T018, T020, T023, T024 |
| FR-005 | T005, T018, T020, T023, T024 |
| FR-006 | T004–T006, T014, T020, T023–T024 |
| FR-007 | T022–T024 |
| FR-008 | T025–T027, T029–T032 |
| FR-009 | T028, T030 |
| FR-010 | T025–T030 |
| FR-011 | T004–T006, T020, T027, T029 |
| FR-012 | T007–T010, T014, T020–T024 |
| FR-013 | T025–T027, T030 |
| FR-014 | T011, T017–T024 |
| FR-015 | T022, T025–T030 |
| FR-016 | T004, T012, T014–T015, T020, T023–T024 |
| SC-001 | T001–T003, T013, T016, T031–T032 |
| SC-002 | T011–T016 |
| SC-003 | T017–T021, T025–T027, T030, T032 |
| SC-004 | T004–T006, T020, T023–T024 |
| SC-005 | T022, T025–T030 |
| SC-006 | T028, T030 |
| SC-007 | T007–T010, T014, T020–T024 |
| SC-008 | T011, T014, T017–T024, T030 |

## Dependencies & Execution Order

### Phase dependencies

- Setup T001–T003 precedes all implementation. T002 and T003 can run independently after package paths are agreed; T001 is prerequisite for package build work.
- Foundational T004–T010 follows setup. T004/T005 can be developed independently; T006 depends on both validators. T007 depends on shared model/attribute semantics; T008 depends on T007. T009 precedes mutation middleware and T010 prepares Owner evidence for that boundary.
- US1 follows foundational attribute and transaction primitives. T011 and T012 can proceed in parallel; T013 follows both; T014 follows schemas and validators; T015 follows T014.
- US2 follows US1's attribute-definition model and foundational integrity/transaction work. T017/T018 can proceed in parallel; T019 follows them; T020/T021 depend on registered models and foundational services; T022 follows T020/T021/T009; T023 follows corresponding behavior; T024 prepares Owner checks after scenarios are defined.
- US3 follows US2's models, lifecycle rules, and shared transaction boundary. T025 precedes routes; T026/T028 can proceed independently once eligibility and model UIDs are available; T027 follows T026; T029 covers final behavior; T030 prepares Owner checks.
- Phase 6 follows all three stories. T031/T032/T033 follow their implemented interfaces; T034 follows implementation and unit suite; T035 is the Architect Review gate; T036 is the Owner VALIDATE gate and cannot begin before Architect approval and exact-SHA unit/source evidence.

### User story dependencies

- **US1 (P1)**: after Foundational; no other story dependency. Suggested MVP.
- **US2 (P2)**: after US1 attribute-definition foundation and Foundational integrity/transaction work.
- **US3 (P3)**: after US2 models and publication/eligibility behavior.

## Parallel opportunities

- T004 and T005; T011 and T012; T017 and T018 may proceed in parallel because they target separate files and have no dependency on each other.
- T002/T003, T007/T009, T026/T028 and independent test-preparation files can proceed in parallel after their stated prerequisites.
- Do not parallelize tasks that edit the same file, and do not start a later story before its listed model/service dependencies are complete.

## Independent test criteria per story

- **US1**: Clean Strapi 5 host installs the local package; standard Content Manager manages two synthetic categories with different configured category attributes, without category-specific host code.
- **US2**: Both categories contain valid products/variants; each complete variant retains unique SKU, exact price/currency and integer stock; invalid writes leave prior valid values unchanged; incomplete publication is rejected.
- **US3**: Public list/detail expose only eligible DTOs; hidden or invalid chains stay hidden; public zero stock is marked unavailable; anonymous and insufficiently authorized callers cannot mutate catalog data.

## Implementation strategy

Implement and verify US1 first as the smallest useful MVP. Continue to US2 only after the required Architect Review and Owner approval for the applicable stage. Continue to US3 after its dependencies and approvals. The later Architect Review is static; Owner VALIDATE covers prepared non-unit PostgreSQL, integration, contract, HTTP/admin and E2E checks only after the required gates. Codex does not execute those non-unit checks.

## Final stage gates

- Architect independently reviews the exact delivered remote revision and records blocking defects, required corrections, and optional improvements separately. No stage is approved by task completion alone.
- After required corrections and applicable unit/source evidence, Owner approval is required before advancing to the next development stage.
- Owner VALIDATE is a separate later stage. It requires Architect static approval and successful required unit/source verification bound to the same full SHA. Dynamic checks remain pending until Owner returns actual outputs; no implementation or validation task is marked complete by preparation alone.
