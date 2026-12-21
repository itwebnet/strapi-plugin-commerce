# Tasks: Configurable Attribute Editor

**Input**: Approved design documents in `specs/002-configurable-attribute-editor/` at PLAN SHA `c4b2ca99be224fa764a252a4d71ff7b56567c0d3`.

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/administration.md`, `contracts/compatibility.md`, and `quickstart.md`.

**Validation boundary**: During a later authorized IMPLEMENT stage, Codex may execute only isolated unit groups U1–U7 and permitted non-runtime source checks. Tasks V1–V12 prepare guarded dynamic acceptance; Owner executes them only after independent Architect static approval, required exact-revision unit/source success, and Owner stage authorization. No dynamic check is marked executed here.

**Organization**: Tasks are grouped by approved user story. Shared schema, server contracts, and preserved transaction boundaries are prerequisites; no new API or separate administration application is introduced.

## Phase 1: Setup

**Purpose**: Prepare the existing plugin structure and permitted source-check configuration for the later implementation, without changing Feature 001 behavior.

- [ ] T001 [P] Add only the Strapi admin/SDK peer, TSX, and source-check configuration required by the approved plan in `package.json`, `package-lock.json`, and `tsconfig.json`; preserve existing scripts and Feature 001 validation guards.
- [ ] T002 [P] Add the plugin-owned native custom-field admin entry points to `admin/src/index.ts` and keep registration in the existing plugin entry lifecycle.

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Define the additive schema and shared typed validation/read contracts on which all stories depend.

- [ ] T003 Add nullable native `displayName` and JSON custom-field `allowedValues` to `server/src/content-types/attribute-definition/schema.ts`; leave existing identities, relations, names, storage, defaults, and collections unchanged.
- [ ] T004 Register the two `commerce` custom fields through the native server registration path in `server/src/register.ts`; preserve the existing JSON-backed `attributes` field and native Content Manager CRUD/RBAC/Draft & Publish.
- [ ] T005 Extend the typed definition projection and loaders in `server/src/services/attribute-definition-service.ts` to carry optional label/list metadata while retaining legacy definitions and existing category/level filtering.
- [ ] T006 Add pure definition/list validation and strict typed membership rules in `server/src/services/attribute-validation.ts`; implement `allowedValues` and `displayName` constraints exactly as defined for `AttributeDefinition.allowedValues` and `AttributeDefinition.displayName` in `specs/002-configurable-attribute-editor/data-model.md`.
- [ ] T007 [P] Add isolated U1 scalar/list regression units in `tests/unit/attribute-validation.test.ts` for all existing scalar types, absent/zero/false/empty-string distinctions, malformed supplied values, legacy null/absent metadata, and strict membership including an explicitly empty list.

**Checkpoint**: Additive definition metadata and shared typed rules are available; no existing public response or mutation path changes without a story task.

## Phase 3: User Story 1 - Configure category characteristics (Priority: P1)

**Goal**: Configure category-scoped definitions at category, product, or variant level, including stable key, type, requiredness, optional human-readable label, and optional single-choice list, using native Content Manager forms.

**Independent Test**: In a disposable Strapi 5.67.0 host, an authorized administrator configures synthetic definitions of each existing type at all three levels and for two categories through the native definition collection; reopening the definitions retains their settings, while native permissions remain in effect. This is Owner-only dynamic validation V2 and remains pending until its gate.

### Codex isolated units (U5 definition behavior)

- [ ] T008 [P] [US1] Add isolated U5 definition-candidate units in `tests/unit/category-attributes.test.ts` for legacy label fallback, name-only edits, type/list/requiredness changes, referenced identity/removal, and compatible versus incompatible draft/published value candidates.

### Implementation

- [ ] T009 [US1] Expose `displayName` and `allowedValues` in the native Attribute Definition collection layout using `server/src/content-types/attribute-definition/schema.ts` and the registered inputs in `admin/src/components/allowed-values-input.tsx`; retain the stable `key` as the stored value key and fall back to it when the label is unset.
- [ ] T010 [US1] Implement the typed, optional single-choice definition input in `admin/src/components/allowed-values-input.tsx`; preserve null/absent as unrestricted and empty array as an explicitly empty list, and reject malformed, mixed-type, nested, unsafe-integer, or non-finite entries using the canonical `AttributeDefinition.allowedValues` rules in `specs/002-configurable-attribute-editor/data-model.md`.
- [ ] T011 [US1] Carry definition metadata through existing mutation reads and projections in `server/src/services/attribute-definition-service.ts` and `server/src/services/catalog-mutation.ts` without adding a route, endpoint, or public DTO field.

**Checkpoint**: Definitions are managed with native Content Manager and existing definition authorization; no per-category code or manual JSON is needed.

## Phase 4: User Story 2 - Enter product and variant values (Priority: P1)

**Goal**: Show applicable typed fields for category/product/variant editing, resolve current parent scope safely, and preserve the complete existing attribute map through form changes.

**Independent Test**: With synthetic records, select or change category/product parents and verify fields follow only a positively confirmed readable parent/category, then enter and reopen typed values while retaining untouched keys. Dynamic browser verification is Owner-only V3/V4 and remains pending.

### Codex isolated units (U2–U4)

- [ ] T012 [P] [US2] Add isolated U2 form codec units in `tests/unit/attribute-editor-codecs.test.ts` for whole-number/finite-number parsing, typed choice tokens, unset versus empty string/zero/false, explicit clear, reset, and pending invalid numeric text represented as an invalid null map/list element rather than the old value or omission.
- [ ] T013 [P] [US2] Add isolated U3 scope-adapter units in `tests/unit/attribute-editor-scope.test.ts` for saved relations and unsaved connect/disconnect deltas, category/product/variant scope, conflicting and stale responses, ID-only relation rejection, and denied/empty/mismatched native detail reads.
- [ ] T014 [P] [US2] Add isolated U4 map-preservation units in `tests/unit/attribute-editor-map.test.ts` proving edits/clear affect only one key and loading, errors, permission changes, hidden definitions, and scope refreshes retain all untouched or unavailable keys.

### Implementation

- [ ] T015 [US2] Implement pure scalar, choice, and full-map codecs in `admin/src/utils/attribute-editor.ts`; retain existing scalar kinds and reject truncation/coercion, preserve untouched keys, and represent invalid in-progress numeric input so native Save/Publish cannot silently submit a previous value or absent key.
- [ ] T016 [US2] Implement the pinned native Content Manager parent/context and metadata adapter in `admin/src/hooks/use-attribute-scope.ts`; treat relation IDs as candidates only, require identity-matched successful native draft detail/read permission for product and category, verify each returned definition's category and level, ignore stale responses, and fail closed when scope cannot be proven.
- [ ] T017 [US2] Implement the JSON-backed typed value editor in `admin/src/components/attributes-input.tsx`; render text, safe integer, finite number, boolean, and single-choice controls with requiredness/label fallback, keep absent distinct from `''`, `0`, and `false`, and write the full retained map through native `onChange`.
- [ ] T018 [US2] Register and wire the value custom field for the existing `attributes` field in `admin/src/index.ts`; preserve native form values during loading, errors, parent changes, and unavailable metadata, and never prune hidden or unknown keys.

**Checkpoint**: The native record editor follows verified scope and preserves typed maps; server validation and lifecycle guarantees remain authoritative.

## Phase 5: User Story 3 - Continue normal catalog lifecycle and access rules (Priority: P2)

**Goal**: Keep Feature 001 validation, permissions, transaction/rollback behavior, Draft & Publish, and public read contracts intact while definition/list changes and native errors remain safe.

**Independent Test**: Owner uses guarded native HTTP, browser, RBAC, lifecycle, migration, and PostgreSQL procedures V1/V5–V12 against a disposable host/copy after static and unit/source gates; compare permitted state before/after rejected operations and verify public DTOs. None of these dynamic procedures is executed by Codex.

### Codex isolated units (U6–U7)

- [ ] T019 [P] [US3] Add isolated U6 safe native-error units in `tests/unit/attribute-editor-errors.test.ts` for allowlisted field/key array paths, nested errors, malformed/dotted/prototype keys, conditional/action/field denial, hidden mixed conflicts, missing actor, and redaction in top-level and details messages.
- [ ] T020 [P] [US3] Extend isolated U7 baseline units in `tests/unit/catalog-integrity.test.ts`, `tests/unit/public-catalog.test.ts`, and `tests/unit/catalog-transaction.test.ts` to cover list propagation and prove existing SKU/price/currency/stock, lifecycle, eligibility, public DTO, lock/savepoint/rollback behavior remains unchanged.

### Implementation

- [ ] T021 [US3] Enforce list membership and affected retained-draft/published value checks for definition/list edits in `server/src/services/attribute-definition-service.ts` and `server/src/services/catalog-integrity.ts`; reject incompatible changes atomically and retain existing identity, requiredness, descendant, last-complete-variant, and published-child unpublish rules.
- [ ] T022 [US3] Preserve the existing transaction boundary while applying list validation to every enabled mutation path in `server/src/services/catalog-mutation.ts`, `server/src/services/commercial-validation.ts`, and `server/src/services/variant-service.ts`; validation must remain inside `withCatalogTransaction`, existing lock, and full-operation savepoint.
- [ ] T023 [US3] Project only readable conflicts to native Content Manager errors in `server/src/services/errors.ts` and `server/src/controllers/catalog.ts`; validate native array paths against known fields/keys and redact unsafe or unreadable nested details, top-level messages, identifiers, and counts.
- [ ] T024 [US3] Preserve Feature 001 public route and DTO shapes while carrying allowed-list eligibility through existing reads in `server/src/services/public-catalog.ts` and `server/src/services/attribute-definition-service.ts`; never project `displayName` or `allowedValues` publicly.

**Checkpoint**: Incompatible operations reject without loss, permission-safe feedback is actionable where readable, and existing lifecycle/public contracts remain unchanged.

## Phase 6: Owner acceptance preparation and cross-cutting gates

**Purpose**: Prepare dynamic validation against the approved plan without running services, databases, browser checks, builds, or any V scenario as Codex.

- [ ] T025 Prepare the Owner guarded fresh-install and retained-data migration procedure in `tests/integration/attribute-editor-upgrade.acceptance.md`; bind it to a separately approved disposable copy and recoverable pre-upgrade snapshot, compare IDs/maps/scalar kinds/relations/draft anchors/public DTOs, verify exactly the two nullable definition additions, native layout compatibility, and repeat-start idempotence, and preserve the Feature 001 validation environment.
- [ ] T026 Prepare guarded native browser and HTTP procedures for V2–V6 in `tests/integration/attribute-editor.acceptance.md`; cover all types/levels, parent changes, transient invalid inputs, drafts/publication, requiredness, typed lists, and direct invalid submissions, marking every procedure Owner-run and pending.
- [ ] T027 Prepare guarded Owner procedures for V7–V12 in `tests/integration/attribute-editor.acceptance.md`; cover definition/reparent conflicts, permission-safe errors, bulk/lifecycle regression, independent-connection PostgreSQL races/rollback, and public compatibility without weakening existing Feature 001 host guards.
- [ ] T028 [P] Preserve exact Feature 001 host validation protections while preparing Feature 002 source/artifact identity in `tests/integration/helpers/owner-host.ts`; retain loopback, disposable host/database, artifact, and credential-redaction guards and do not alter the accepted Feature 001 validation environment.
- [ ] T029 Verify every approved FR-001–FR-013 and SC-001–SC-007 has an implementing or acceptance-preparation task and record the requirement-to-U/V/task mapping in `specs/002-configurable-attribute-editor/tasks.md`.
- [ ] T030 Run only approved isolated unit groups U1–U7 and permitted non-runtime source checks after later implementation, bind actual outputs to the exact delivered source SHA in `specs/002-configurable-attribute-editor/tasks.md` and Issue #3, and leave all Owner dynamic procedures V1–V12 pending for their separate gate.
- [ ] T031 Prepare the Constitution 1.0.0 check, full-diff/document validation, `git diff --check`, and exact source/artifact SHA evidence for the implementation delivery record in `specs/002-configurable-attribute-editor/tasks.md`; do not claim a check passed without its recorded output.

**Owner validation gate**: Owner runs V1–V12 only after Architect static review of the exact remote implementation SHA, required Codex unit/source checks pass for that SHA, and Owner approves the next stage. Record actual commands/configuration/results; prepared procedures and unit mocks are not runtime evidence.

## Requirement and acceptance coverage

| Approved requirement | Tasks | Unit evidence prepared for Codex | Dynamic acceptance prepared for Owner |
|---|---|---|---|
| FR-001 | T003, T005, T009, T011 | U5 | V2, V3, V7 |
| FR-002 | T006, T009, T010 | U1, U5 | V2, V4, V5 |
| FR-003 | T013, T016–T018 | U3, U4 | V2, V3, V9 |
| FR-004 | T015, T017 | U1, U2 | V2, V4, V5 |
| FR-005 | T006, T021–T023 | U1, U5, U6 | V5, V6, V10 |
| FR-006 | T014, T015, T017–T018 | U2, U4 | V1, V4, V8 |
| FR-007 | T021–T024 | U5, U7 | V5, V10, V12 |
| FR-008 | T016, T018, T023, T028 | U4, U6 | V9 |
| FR-009 | T020, T022, T024 | U7 | V1, V10–V12 |
| FR-010 | T009–T018 | U2, U3 | V2–V4 |
| FR-011 | T003–T006, T010–T011, T015, T021–T024 | U1, U2, U5, U7 | V1, V4, V6, V11, V12 |
| FR-012 | T008, T014, T021–T023 | U4–U6 | V7–V11 |
| FR-013 | T003, T005, T009, T011, T024 | U4, U5, U7 | V1, V2, V7, V12 |
| SC-001 | T009–T018 | U1–U3 | V2–V4 |
| SC-002 | T013–T018 | U2–U4 | V3–V5 |
| SC-003 | T006, T015, T021–T023 | U1, U5, U6 | V5, V6 |
| SC-004 | T014–T018, T025 | U2, U4 | V1, V4 |
| SC-005 | T020–T028 | U5–U7 | V9–V12 |
| SC-006 | T006, T010, T015, T021 | U1, U2, U5 | V1, V4, V6 |
| SC-007 | T008, T014, T021–T024 | U4–U7 | V7–V9, V12 |

## Dependencies and execution order

1. Complete setup T001–T002 before implementation; they are independent file/configuration tasks.
2. Complete shared foundation T003–T007 before any user story; T002/T003/T004 establish native fields, T005/T006 establish server metadata rules, and U1 (T007) is written before the first matching implementation task.
3. Implement stories in the approved priority order. US1 (T008–T011) depends on the foundation; its metadata projection T011 precedes consumer work. US2 (T012–T018) follows native field registration and metadata contracts, with U2–U4 before their codecs/adapter/editor. US3 (T019–T024) follows both native editors and server projections, with U6/U7 before their error/integrity changes.
4. Prepare cross-cutting evidence after the implementation paths exist: T025 migration, T026–T027 Owner procedures, then T028 host identity/guard review. T029 maps complete task coverage. T030 is a later IMPLEMENT-only Codex execution gate; T031 records implementation delivery checks. Neither is performed during TASKS.
5. Architect reviews the exact remote implementation revision and Owner approves before the Owner-only V1–V12 gate. V1–V12 are never substitutes for U1–U7 or source checks.

### Story dependencies

- **US1 (P1)** depends on Phase 2. It establishes configurable definition metadata consumed by US2 and US3.
- **US2 (P1)** depends on Phase 2 and US1 definition metadata/projection (T005/T009/T011); its parent-scope adapter requires the existing native relation contract and positive read confirmation.
- **US3 (P2)** depends on Phase 2 and the US1/US2 metadata and value paths; all added checks stay within Feature 001 server transaction/lifecycle boundaries.

### Parallel opportunities

- T001 and T002 touch independent files. In the foundation, U1 test preparation T007 can proceed independently from the schema registration tasks until integration.
- Within US2, U2 codec, U3 scope, and U4 preservation unit files (T012–T014) are independent. Their implementation remains ordered by shared codec/context contracts; do not parallelize edits to the same custom-field files.
- Within US3, U6 and U7 unit files (T019–T020) are independent. Do not parallelize server edits that touch the same validation or transaction paths.
- Owner scenarios V1–V12 are prepared as a suite with explicit preconditions; execution is not parallelized or delegated by these tasks.

### Implementation strategy

1. **MVP**: Complete setup and foundation, then US1 definition configuration and its isolated U1/U5 evidence. Validate that increment only through Codex unit/source checks and the later approved Owner V2 procedure.
2. Complete US2 typed record editing and parent resolution; run only U2–U4 as isolated units, then await static review before Owner V3/V4.
3. Complete US3 integrity, permissions, error projection, and public/lifecycle compatibility; run only U6/U7 as isolated units, then await static review before applicable Owner scenarios.
4. Complete cross-cutting Owner procedure preparation and exact-SHA evidence. Keep V1–V12 unexecuted until the validation gate is met.

## Notes

- Every task uses the Spec Kit checklist format and names the concrete target path.
- `data-model.md` is canonical for constrained fields. Implementing tasks explicitly cite `AttributeDefinition.displayName` and/or `AttributeDefinition.allowedValues` where applicable; no independent constraint set is introduced here.
- Architect corrections incorporated from the approved PLAN: native ID-only relations are not read authorization; positive identity-matched native draft detail/read permission and returned category/level verification are required; invalid transient numeric input must remain pending as an invalid null map/list element so Save/Publish is rejected; native error paths/details are allowlisted and permission-projected; migration runs only against an approved disposable copy with a recoverable snapshot and preserves the accepted Feature 001 validation environment and native layouts.
- Tasks specify preparation separately from execution. No test, build, service, database, migration, browser, dynamic acceptance, or implementation work is performed during TASKS.
