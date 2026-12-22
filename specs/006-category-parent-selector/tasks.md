---
description: "Implementation and validation tasks for Category Parent Selector"
---

# Tasks: Category Parent Selector

**Input**: Design documents from `specs/006-category-parent-selector/`

**Prerequisites**: Approved `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/administration.md`, and `quickstart.md`.

**Tests**: Prepare isolated unit tests for the pure option/path transformation. Owner-only integration, UI, compatibility, and runtime checks are prepared for VALIDATE and must not be executed by Codex.

**Organization**: Tasks are grouped by the three approved user stories. Implementation work begins only after this TASKS revision passes independent Architect Review and Owner approval.

## Phase 1: Setup

**Purpose**: Confirm implementation targets against the pinned project and approved plan.

- [X] T001 Verify the pinned Strapi custom-field registration and Design System Combobox declarations in `package.json`, `package-lock.json`, `server/src/register.ts`, and `admin/src/index.ts`; do not change dependencies.

## Phase 2: Foundational

**Purpose**: Establish the field and value invariants all stories depend on.

- [X] T002 Record and preserve the `Category.parentDocumentId` nullable string contract from `data-model.md` (`Category.parentDocumentId`) when annotating `server/src/content-types/category/schema.ts`; keep the same field name and persisted value semantics.
- [X] T003 Confirm the existing Category Tree read and native mutation guard remain the only data and hierarchy authorities in `server/src/controllers/category-tree-admin.ts`, `server/src/services/category-tree-admin.ts`, and `server/src/services/catalog-mutation.ts`; do not add a route or server validator.

**Checkpoint**: Existing storage, RBAC boundary, and native Save/Publish path remain the shared foundation.

## Phase 3: User Story 1 — Select a parent while editing a category (Priority: P1)

**Goal**: Find and select an eligible published or draft category through its complete human-readable path in the category editor.

**Independent Test**: In Owner VALIDATE, an authorized editor can search full paths, select an eligible parent, save natively, and see the same hierarchy in the Category Tree.

### Unit tests for User Story 1

- [X] T004 [P] [US1] Add isolated tests in `tests/unit/category-parent-options.test.ts` for root-to-node full path labels, path-based search values, and inclusion of accessible draft and published nodes; keep tests independent of Strapi runtime, HTTP, DB, and containers.

### Implementation for User Story 1

- [X] T005 [US1] Register the `category-parent-selector` custom field with the existing string type in `server/src/register.ts` and `admin/src/index.ts`, following the existing Commerce custom-field registration pattern.
- [X] T006 [US1] Annotate the existing `parentDocumentId` attribute with the registered custom-field metadata in `server/src/content-types/category/schema.ts`, preserving the existing nullable string and default.
- [X] T007 [P] [US1] Implement pure tree flattening, full root-to-node path labels, and parent-candidate filtering in `admin/src/utils/category-parent-options.ts`; exclude the edited category and every descendant without changing the tree response.
- [X] T008 [US1] Implement the controlled Strapi Design System Combobox field in `admin/src/components/category-parent-selector.tsx`; use `documentId` only as the form value, display and search by full human-readable path, and pass selection through native `onChange` without issuing a mutation request.
- [X] T009 [US1] Load `GET /commerce/category-tree` once for the selector in `admin/src/components/category-parent-selector.tsx` using the existing authenticated Admin fetch pattern; render published and draft candidates returned under existing permissions.

**Checkpoint**: The native category form offers searchable full-path parent selection and saves through its existing action.

## Phase 4: User Story 2 — Create a root category or change its parent (Priority: P1)

**Goal**: Support root creation, explicit parent clearing, and changing a parent while retaining the category's descendants.

**Independent Test**: In Owner VALIDATE, create a root, assign a parent, change it, and clear it; verify native saves and resulting placements after each operation.

### Unit tests for User Story 2

- [X] T010 [P] [US2] Extend `tests/unit/category-parent-options.test.ts` to cover an empty eligible-candidate result without manufacturing a parent value; cover explicit clear-to-null through the Owner VALIDATE scenario in `specs/006-category-parent-selector/quickstart.md`.

### Implementation for User Story 2

- [X] T011 [US2] Implement available-selector selection and explicit clear behavior in `admin/src/components/category-parent-selector.tsx`; selecting writes the chosen logical `documentId`, and only explicit clear writes `null`.
- [X] T012 [US2] Verify the field remains integrated with the native Content Manager form value and actions in `admin/src/components/category-parent-selector.tsx`; do not add custom save, publish, or descendant mutation behavior.

**Checkpoint**: Root, reassignment, and removal use the existing `parentDocumentId` value and native save flow.

## Phase 5: User Story 3 — Preserve valid hierarchy and existing behavior (Priority: P1)

**Goal**: Preserve the existing all-or-nothing RBAC boundary, hierarchy checks, Draft & Publish rules, data, and public contracts.

**Independent Test**: In Owner VALIDATE, unavailable reads preserve a pre-existing parent on unrelated saves; invalid cycles remain rejected; publication and existing Category Tree/API behavior remain unchanged.

### Unit tests for User Story 3

- [X] T013 [P] [US3] Extend `tests/unit/category-parent-options.test.ts` to verify the edited category and all descendants are excluded from selectable candidates, including draft descendants.
- [X] T014 [US3] Reuse and assess existing isolated hierarchy coverage in `tests/unit/category-hierarchy.test.ts` and tree authorization coverage in `tests/unit/category-tree-admin.test.ts`; add no duplicate server validator or weaker assertion.

### Implementation for User Story 3

- [X] T015 [US3] Handle loading, denied, failed, and incomplete tree reads in `admin/src/components/category-parent-selector.tsx`; disable selection and clearing and preserve the existing form value without emitting fallback `null` or empty values.
- [X] T016 [US3] Handle an unresolved current non-null parent in `admin/src/components/category-parent-selector.tsx`; keep the selector unavailable and preserve that value exactly, while showing a generic state that exposes no protected IDs or labels.
- [X] T017 [US3] Keep cycle and parent validity enforcement in `server/src/services/catalog-mutation.ts` and `server/src/services/category-service.ts`; do not change their behavior, storage, routes, or public API contracts for this feature.

**Checkpoint**: UI unavailability cannot erase the current parent; existing server integrity and lifecycle guarantees remain authoritative.

## Phase 6: Verification preparation and cross-cutting checks

**Purpose**: Prepare Owner-run dynamic validation and Codex-permitted source/unit verification; only Owner executes the dynamic checks.

- [X] T018 [P] Update `specs/006-category-parent-selector/quickstart.md` with guarded Owner VALIDATE steps for create, change, clear, full-path search, cycle exclusions, RBAC and value preservation when unavailable, Draft & Publish, Category Tree/public API compatibility, and host upgrade with existing data.
- [X] T019 [P] Record the isolated unit command and permitted source-check commands in `specs/006-category-parent-selector/quickstart.md`; identify Codex as preparer/runner of isolated unit and source checks and Owner as the sole runner of integration, UI, host, and runtime checks.
- [X] T020 Inspect the available package scripts in `package.json` and run the selected non-runtime source checks for the changed TypeScript files; do not invoke aggregate scripts that run tests or runtime operations.
- [X] T021 Review the implementation diff against `specs/006-category-parent-selector/spec.md`, `data-model.md`, `contracts/administration.md`, and Features 001–005 contracts; confirm no dependency, route, migration, storage field, API contract, ABS, DEV, or PROD change.

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: T001 precedes implementation and confirms the already pinned APIs.
- **Foundational (Phase 2)**: T002 and T003 precede all user-story implementation.
- **User Stories (Phases 3–5)**: Each depends on T001–T003. US2 and US3 build on the field and option implementation in US1, so execute in order US1 → US2 → US3.
- **Owner VALIDATE preparation (Phase 6)**: T018–T019 may be prepared independently of product implementation, but dynamic execution is deferred until the required later approvals and exact-revision checks. T020 follows implementation and all relevant tests/source checks.

### Task dependencies

- T005 and T006 establish the field registration and metadata before the input is wired.
- T007 can proceed in parallel with T005/T006 after T001–T003; T008 depends on T005–T007.
- T009 depends on T008.
- T010–T012 depend on the US1 field and option behavior.
- T013–T017 depend on US1; T015–T016 modify the same component as T008/T009/T011/T012 and must be applied sequentially with those tasks.
- T018–T019 are documentation-only preparations and can run in parallel with code tasks when artifacts remain consistent.
- T020 follows implementation and unit tests; T021 is the final cross-artifact review task.

### Parallel opportunities

- T004 can be authored alongside T005/T006, with the agreed test helper contract.
- T007 can be implemented alongside registration/metadata tasks before Combobox integration.
- T013 can be authored alongside T015–T016 only if the test author does not edit the component; these test changes are to a separate file.
- T018 and T019 can be combined or done in parallel as separate edits only if their changes to `quickstart.md` are coordinated.

## Parallel Example: User Story 1

```text
Task: T004 tests in tests/unit/category-parent-options.test.ts
Task: T005/T006 custom-field registration and metadata in server/src/register.ts, admin/src/index.ts, and server/src/content-types/category/schema.ts
Task: T007 path and candidate helper in admin/src/utils/category-parent-options.ts
```

## Implementation Strategy

### MVP first

1. Complete setup and foundational tasks T001–T003.
2. Complete US1 (T004–T009) to make eligible full-path selection work in the existing form.
3. Complete US2 (T010–T012) for root, clear, and reassignment behavior.
4. Complete US3 (T013–T017) for unavailable-state preservation and hierarchy compatibility.
5. Run isolated unit/source checks as assigned in the approved IMPLEMENT stage. Do not execute Owner VALIDATE checks.

### Incremental delivery

US1, US2, and US3 are all P1 and form one complete feature. Do not deliver a selector that cannot safely preserve its current value or represent root/change operations. Owner VALIDATE remains a separate later stage and is not considered passed by unit/source checks.

## IMPLEMENT verification record

- Node.js `22.23.4` and npm `10.9.9` were active through the repository's `.nvmrc` using the installed NVM script.
- `npm run typecheck`: PASS.
- `npm run unit:compile`: PASS.
- Isolated `category-parent-options`, `category-hierarchy`, and `category-tree-admin` unit files: PASS, 21 tests total.
- `git diff --check`: PASS.
- No build, Strapi host, UI, HTTP, integration, E2E, container, database, DEV, PROD, or ABS check was run. All Owner VALIDATE scenarios in `quickstart.md` remain pending.
- The exact delivered commit SHA and remote match are reported with the Git delivery result.
