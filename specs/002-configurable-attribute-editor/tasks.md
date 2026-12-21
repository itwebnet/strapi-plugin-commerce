# Tasks: Configurable Attribute Editor

**Input**: Approved design documents in `specs/002-configurable-attribute-editor/` at PLAN SHA `c4b2ca99be224fa764a252a4d71ff7b56567c0d3`.

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/administration.md`, `contracts/compatibility.md`, and `quickstart.md`.

**Validation boundary**: During a later authorized IMPLEMENT stage, Codex may execute only isolated unit groups U1–U7 and permitted non-runtime source checks. Tasks V1–V12 prepare guarded dynamic acceptance; Owner executes them only after independent Architect static approval, required exact-revision unit/source success, and Owner stage authorization. No dynamic check is marked executed here.

**Organization**: Tasks are grouped by approved user story. Shared schema, server contracts, and preserved transaction boundaries are prerequisites; no new API or separate administration application is introduced.

## Phase 1: Setup

**Purpose**: Prepare the existing plugin structure and permitted source-check configuration for the later implementation, without changing Feature 001 behavior.

- [X] T001 [P] Add the pinned Strapi 5.67.0 native type package as a development-only proof dependency alongside the existing Strapi admin/SDK peer, TSX, and source-check configuration in `package.json`, `package-lock.json`, `tsconfig.json`, and `tests/unit/tsconfig.json`; preserve source scripts and Feature 001 validation guards. SDK peer externalization keeps Strapi/React/Content Manager runtimes out of the plugin bundle.
- [X] T002 [P] Add the plugin-owned native custom-field admin entry points to `admin/src/index.ts` and keep registration in the existing plugin entry lifecycle.

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Define the additive schema and shared typed validation/read contracts on which all stories depend.

- [X] T003 Add nullable native `displayName` and JSON custom-field `allowedValues` to `server/src/content-types/attribute-definition/schema.ts`; leave existing identities, relations, names, storage, defaults, and collections unchanged.
- [X] T004 Register the two `commerce` JSON custom fields through `server/src/register.ts` before schema conversion; set the existing `attributes` field to `plugin::commerce.attributes-editor` in `server/src/content-types/category/schema.ts`, `server/src/content-types/product/schema.ts`, and `server/src/content-types/variant/schema.ts`, preserving the field name, normalized JSON type, default and native Content Manager CRUD/RBAC/Draft & Publish.
- [X] T005 Extend the typed definition projection and loaders in `server/src/services/attribute-definition-service.ts` to carry optional label/list metadata while retaining legacy definitions and existing category/level filtering.
- [X] T006 Add isolated U1 scalar/list regression units in `tests/unit/attribute-validation.test.ts` for all existing scalar types, absent/zero/false/empty-string distinctions, malformed supplied values, legacy null/absent metadata, and strict membership including an explicitly empty list.
- [X] T007 Add pure definition/list validation and strict typed membership rules in `server/src/services/attribute-validation.ts`; implement `allowedValues` and `displayName` constraints exactly as defined for `AttributeDefinition.allowedValues` and `AttributeDefinition.displayName` in `specs/002-configurable-attribute-editor/data-model.md`.

**Checkpoint**: Additive definition metadata and shared typed rules are available; no existing public response or mutation path changes without a story task.

## Phase 3: User Story 1 - Configure category characteristics (Priority: P1)

**Goal**: Configure category-scoped definitions at category, product, or variant level, including stable key, type, requiredness, optional human-readable label, and optional single-choice list, using native Content Manager forms.

**Independent Test**: In a disposable Strapi 5.67.0 host, an authorized administrator configures synthetic definitions of each existing type at all three levels and for two categories through the native definition collection; reopening the definitions retains their settings, while native permissions remain in effect. This is Owner-only dynamic validation V2 and remains pending until its gate.

### Codex isolated units (U5 definition behavior)

- [X] T008 [P] [US1] Add isolated U5 definition-candidate units in `tests/unit/category-attributes.test.ts` for legacy label fallback, name-only edits, type/list/requiredness changes, referenced identity/removal, compatible versus incompatible draft/published value candidates, and reparent/descendant candidates.

### Implementation

- [X] T009 [US1] Expose `displayName` and `allowedValues` in the native Attribute Definition collection layout using `server/src/content-types/attribute-definition/schema.ts` and `admin/src/components/allowed-values-input.tsx`, without resetting existing saved native layouts; retain the stable `key` as the stored value key and fall back to it when the label is unset.
- [X] T010 [US1] Implement the optional typed list-definition input (enable/disable and add/edit/remove option rows) in `admin/src/components/allowed-values-input.tsx`; preserve null/absent as unrestricted and empty array as an explicitly empty list, propagate native read-only/disabled/submitting state and nested `rawError`, retain incompatible options visibly across type changes until explicitly repaired, and use the pending invalid null-element and native reset/discard semantics from the administration contract; enforce the canonical `AttributeDefinition.allowedValues` rules in `specs/002-configurable-attribute-editor/data-model.md`.
- [X] T011 [US1] Carry definition metadata through existing mutation reads and projections in `server/src/services/attribute-definition-service.ts` and `server/src/services/catalog-mutation.ts` without adding a route, endpoint, or public DTO field.

**Checkpoint**: Definition form and metadata paths are in place; full server integrity/permissions remain mandatory in US3 before any Owner dynamic check.

## Phase 4: User Story 2 - Enter product and variant values (Priority: P1)

**Goal**: Show applicable typed fields for category/product/variant editing, resolve current parent scope safely, and preserve the complete existing attribute map through form changes.

**Independent Test**: With synthetic records, select or change category/product parents and verify fields follow only a positively confirmed readable parent/category, then enter and reopen typed values while retaining untouched keys. Dynamic browser verification is Owner-only V3/V4 and remains pending.

### Codex isolated units (U2–U4)

- [X] T012 [P] [US2] Add isolated U2 form codec units in `tests/unit/attribute-editor-codecs.test.ts` for whole-number/finite-number parsing, typed choice tokens, unset versus empty string/zero/false, explicit clear, reset, and pending invalid numeric text represented as an invalid null map/list element rather than the old value or omission.
- [X] T013 [P] [US2] Add isolated U3 tests against the pure scope adapter used by `admin/src/hooks/use-attribute-scope.ts` in `tests/unit/attribute-editor-scope.test.ts` for saved relations and unsaved connect/disconnect deltas, category/product/variant scope, stale-response gating, ID-only relation rejection, denied/empty/mismatched native detail reads, incomplete pagination, and wrong/unverifiable category or level returned when native filters are sanitized.
- [X] T014 [P] [US2] Add isolated U4 map-preservation units in `tests/unit/attribute-editor-map.test.ts` proving edits/clear affect only one key and loading, errors, permission changes, hidden definitions, and scope refreshes retain all untouched or unavailable keys.

### Implementation

- [X] T015 [US2] Implement pure scalar, choice, and full-map codecs in `admin/src/utils/attribute-editor.ts`; retain existing scalar kinds and reject truncation/coercion, preserve untouched keys, and represent invalid in-progress numeric input so native Save/Publish cannot silently submit a previous value or absent key.
- [X] T016 [US2] Implement the pinned native Content Manager context plus exported `useForm` parent and metadata adapter in `admin/src/hooks/use-attribute-scope.ts` and `admin/src/utils/attribute-scope.ts`; distinguish `isCreatingEntry`, resolve saved relations through native `/content-manager/relations/:model/:id/:targetField` results (not counts), apply live connect/disconnect deltas, require identity-matched readable draft details for product/category, verify each returned definition's readable category and level, follow native pageCount to completion, synchronously hide stale scope, refresh after rejected attribute writes, and fail closed when scope cannot be proven (unreadable list metadata is not unrestricted).
- [X] T017 [US2] Implement the JSON-backed typed value editor with actual pinned `InputProps`, `useField`, and `useForm` types in `admin/src/components/attributes-input.tsx`; render text, safe integer, finite number, boolean, and single-choice controls with requiredness/label fallback and missing-required warnings that do not block incomplete draft Save, keep absent distinct from `''`, `0`, and `false`, show incompatible values/options until explicitly repaired, clear stale raw state on clear/type/scope changes, preserve malformed prior values, consume nested native errors, propagate native disabled/submitting state, and write the full retained map through `onChange(name, map)`.
- [X] T018 [US2] Register and wire the value custom field for the existing `attributes` field in `admin/src/index.ts`; preserve native form values during loading, errors, parent changes, and unavailable metadata, and never prune hidden or unknown keys.

**Checkpoint**: The native record editor paths follow verified scope and preserve typed maps; the complete server integration and all gates still must be satisfied before Owner dynamics.

## Phase 5: User Story 3 - Continue normal catalog lifecycle and access rules (Priority: P2)

**Goal**: Keep Feature 001 validation, permissions, transaction/rollback behavior, Draft & Publish, and public read contracts intact while definition/list changes and native errors remain safe.

**Independent Test**: Owner uses guarded native HTTP, browser, RBAC, lifecycle, migration, and PostgreSQL procedures V1/V5–V12 against a disposable host/copy after static and unit/source gates; compare permitted state before/after rejected operations and verify public DTOs. None of these dynamic procedures is executed by Codex.

### Codex isolated units (U6–U7)

- [X] T019 [P] [US3] Add isolated U6 safe native-error units in `tests/unit/attribute-editor-errors.test.ts` for allowlisted field/key array paths, nested errors, malformed/dotted/prototype keys, conditional/action/field denial, hidden mixed conflicts, missing actor, and redaction in top-level and details messages.
- [X] T020 [P] [US3] Extend isolated U7 baseline units in `tests/unit/catalog-integrity.test.ts`, `tests/unit/public-catalog.test.ts`, and `tests/unit/catalog-transaction.test.ts` to cover list propagation and prove existing SKU/price/currency/stock, lifecycle, eligibility, public DTO, lock/savepoint/rollback behavior remains unchanged.

### Implementation

- [X] T021 [US3] Enforce list membership and affected retained-draft/published value checks for definition/list edits in `server/src/services/attribute-definition-service.ts` and `server/src/services/catalog-integrity.ts`; reject incompatible changes atomically and retain existing identity, requiredness, descendant, last-complete-variant, and published-child unpublish rules.
- [X] T022 [US3] Preserve the existing transaction boundary while applying list validation to every enabled mutation path in `server/src/services/catalog-mutation.ts`, `server/src/services/commercial-validation.ts`, and `server/src/services/variant-service.ts`; validation must remain inside `withCatalogTransaction`, existing lock, and full-operation savepoint.
- [X] T023 [US3] Project only readable conflicts to native Content Manager errors in `server/src/services/errors.ts` and the actual native Document Service mutation/error boundary in `server/src/services/catalog-mutation.ts`; use pinned Strapi 5.67.0 `permission-checker.can('plugin::content-manager.explorer.read', entity, field)` and its one-argument `sanitizeOutput(entity)` default, resolve references sequentially, attach affected-record/snapshot references to definition/delete/descendant/reparent/graph/postcondition paths, validate native array paths, collapse hidden multiplicity, and redact hidden IDs/keys/values/counts in details and top-level messages. Preserve ordinary actionable paths/reasons and Feature 001 SKU conflict semantics. Keep existing transaction/lock/savepoint behavior.
- [X] T024 [US3] Preserve Feature 001 public route and DTO shapes while carrying allowed-list eligibility through existing reads in `server/src/services/public-catalog.ts` and `server/src/services/attribute-definition-service.ts`; never project `displayName` or `allowedValues` publicly.

**Checkpoint**: Incompatible operations reject without loss, permission-safe feedback is actionable where readable, and existing lifecycle/public contracts remain unchanged.

## Phase 6: Owner acceptance preparation and cross-cutting gates

**Purpose**: Prepare dynamic validation against the approved plan without running services, databases, browser checks, builds, or any V scenario as Codex.

- [X] T025 Prepare Owner V1 capture/comparison in `tests/integration/attribute-editor-upgrade.acceptance.ts`, `tests/integration/helpers/owner-host.ts` and companion Markdown; bind to accepted F001 source/artifact SHA, separately identified host/database copy, and a nonempty owner-only recovery snapshot verified before load; compare physical content/join rows and DDL plus logical IDs/maps/scalar kinds/relations/draft anchors, explicitly require new metadata to remain null, require only two nullable/no-default definition columns, and perform a second-start idempotence comparison. Native layout/public DTO observations remain explicit Owner procedure evidence; the original F001 environment remains untouched.
- [X] T026 Prepare guarded native browser and HTTP procedures for V2–V6 in `tests/integration/attribute-editor.acceptance.ts` (native HTTP/server harness) and `tests/integration/attribute-editor.acceptance.md` (browser and invocation instructions); cover all types/levels, parent changes, transient invalid inputs, drafts/publication, requiredness, typed lists, and direct invalid submissions, marking every procedure Owner-run and pending.
- [X] T027 Prepare V7–V12 direct cases in `tests/integration/attribute-editor.acceptance.ts`, `tests/integration/postgres/catalog-transaction.acceptance.ts` and companion Markdown: exact native rejection reasons/paths and unchanged entity/relation state, mixed hidden/readable error redaction using a distinct restricted write actor, in-use list removal plus mixed native bulk publish rollback, incompatible PostgreSQL list/value candidates with exactly one successful mutation and authoritative loser reason, genuine state-changing nested savepoint rollback, and exact public DTO comparison. All remain pending Owner execution.
- [X] T028 Preserve Feature 001 host protections while adapting the branch guard; bind the accepted F001 artifact and isolated-copy identity/recovery snapshot for V1, reject database URL overrides, and verify V2–V12 installed artifact equality, live host PID/cwd and listener ownership, Node.js 22.23.4, Strapi 5.67.0, explicit loopback DB identity, health endpoint and no credential output.
- [X] T029 Verify every approved FR-001–FR-013 and SC-001–SC-007 has an implementing or acceptance-preparation task and record the requirement-to-U/V/task mapping in `specs/002-configurable-attribute-editor/tasks.md`.
- [X] T030 Run all approved isolated U1–U7 coverage and permitted non-runtime source checks; acceptance-harness compilation only; bind final Node 22.23.4/npm 10.9.9 outputs to the delivered correction SHA and leave V1–V12 executions pending.
- [X] T031 Perform the Constitution 1.0.0 check, full-diff/document validation, and `git diff --check`; record exact source SHA evidence for the implementation delivery record (artifact identity requirements for later Owner builds remain pending) in `specs/002-configurable-attribute-editor/tasks.md`; do not claim a check passed without its recorded output.

**Owner validation gate**: Owner runs V1–V12 only after Architect static review of the exact remote implementation SHA, required Codex unit/source checks pass for that SHA, and Owner approves the next stage. Record actual commands/configuration/results; prepared procedures and unit mocks are not runtime evidence.

## Requirement and acceptance coverage

| Approved requirement | Tasks | Unit evidence prepared for Codex | Dynamic acceptance prepared for Owner |
|---|---|---|---|
| FR-001 | T003, T005, T009, T011 | U1, U5 | V2, V3, V7 |
| FR-002 | T007, T009, T010 | U1, U5 | V2, V4, V5 |
| FR-003 | T004, T013, T016–T018 | U3, U4 | V2, V3, V9 |
| FR-004 | T015, T017 | U1, U2 | V2, V4, V5 |
| FR-005 | T007, T021–T023, T027 | U1, U5, U6 | V5, V6, V10 |
| FR-006 | T014, T015, T017–T018 | U2, U4 | V1, V4, V8 |
| FR-007 | T021–T024 | U5, U7 | V5, V10, V12 |
| FR-008 | T016, T018, T023, T028 | U4, U6 | V9 |
| FR-009 | T020, T022, T024 | U5, U7 | V1, V10, V11, V12 |
| FR-010 | T004, T009–T018 | U2, U3 | V2, V3, V4 |
| FR-011 | T003–T007, T010–T011, T015, T021–T024 | U1, U2, U5, U7 | V1, V4, V6, V11, V12 |
| FR-012 | T008, T014, T021–T023 | U4, U5, U6 | V7, V8, V9, V10, V11 |
| FR-013 | T003, T005, T009, T011, T024 | U4, U5, U7 | V1, V2, V7, V12 |
| SC-001 | T004, T009–T018 | U1, U2, U3 | V2, V3, V4 |
| SC-002 | T013–T018 | U2, U3, U4 | V3, V4, V5 |
| SC-003 | T007, T015, T021–T023 | U1, U5, U6 | V5, V6 |
| SC-004 | T014–T018, T025 | U2, U4 | V1, V4 |
| SC-005 | T020–T028 | U5, U6, U7 | V9, V10, V11, V12 |
| SC-006 | T007, T010, T015, T021 | U1, U2, U5 | V1, V4, V6 |
| SC-007 | T008, T014, T021–T024 | U4, U5, U6, U7 | V7, V8, V9, V12 |

## Dependencies and execution order

1. Complete setup T001–T002 before implementation; they are independent file/configuration tasks.
2. Complete shared foundation T003–T007 before any user story; T002/T003/T004 establish native fields, T005 establishes metadata reads, U1 (T006) is written and its new regression cases checked before the matching validation implementation T007.
3. Implement stories in the approved priority order. US1 (T008–T011) depends on the foundation; its metadata projection T011 precedes consumer work. US2 (T012–T018) follows native field registration and metadata contracts, with U2–U4 before their codecs/adapter/editor. US3 (T019–T024) follows both native editors and server projections, with U6/U7 before their error/integrity changes. Complete U5 candidate evidence when US3 server changes are in place.
4. Prepare cross-cutting evidence after the implementation paths exist: T025 migration, T026–T027 Owner procedures, then T028 host identity/guard review. T029 maps complete task coverage. T030 is a later IMPLEMENT-only Codex execution gate; T031 records implementation delivery checks. Neither is performed during TASKS.
5. Architect reviews the exact remote implementation revision and Owner approves before the Owner-only V1–V12 gate. V1–V12 are never substitutes for U1–U7 or source checks.

### Story dependencies

- **US1 (P1)** depends on Phase 2. It establishes configurable definition metadata consumed by US2 and US3.
- **US2 (P1)** depends on Phase 2 and US1 definition metadata/projection (T005/T009/T011); its parent-scope adapter requires the existing native relation contract and positive read confirmation.
- **US3 (P2)** depends on Phase 2 and the US1/US2 metadata and value paths; all added checks stay within Feature 001 server transaction/lifecycle boundaries.

### Parallel opportunities

- T001 and T002 touch independent files.
- Write new isolated regression cases before their corresponding implementation and verify the relevant red-to-green result (existing baseline cases may already pass); no non-unit checks are run. Within US2, U2 codec, U3 scope, and U4 preservation unit files (T012–T014) are independent. Their implementation remains ordered by shared codec/context contracts; do not parallelize edits to the same custom-field files.
- Within US3, U6 and U7 unit files (T019–T020) are independent. Do not parallelize server edits that touch the same validation or transaction paths.
- Owner scenarios V1–V12 are prepared as a suite with explicit preconditions; execution is not parallelized or delegated by these tasks.

### Implementation strategy

1. **First implementation increment**: Complete setup and foundation, then US1 definition configuration and prepare its isolated U1/U5 evidence. This is not a separately usable or releasable increment before server integrity and permissions are complete.
2. Complete US2 typed record editing and parent resolution; run only U2–U4 as isolated units, with Owner V3/V4 remaining pending.
3. Complete US3 integrity, permissions, error projection, and public/lifecycle compatibility; complete U5–U7 as isolated units, with Owner scenarios remaining pending.
4. Complete cross-cutting Owner procedure preparation and exact-SHA evidence. Deliver the complete US1–US3 implementation together for independent static review; keep all V1–V12 unexecuted until the validation gate is met.

## Notes

- Every task uses the Spec Kit checklist format and names the concrete target path.
- `data-model.md` is canonical for constrained fields. Implementing tasks explicitly cite `AttributeDefinition.displayName` and/or `AttributeDefinition.allowedValues` where applicable; no independent constraint set is introduced here.
- Architect corrections incorporated from the approved PLAN: native ID-only relations are not read authorization; positive identity-matched native draft detail/read permission and returned category/level verification are required; invalid transient numeric input must remain pending as an invalid null map/list element so Save/Publish is rejected; native error paths/details are allowlisted and permission-projected; migration runs only against an approved disposable copy with a recoverable snapshot and preserves the accepted Feature 001 validation environment and native layouts.
- Tasks specify preparation separately from execution. No test, build, service, database, migration, browser, dynamic acceptance, or implementation work is performed during TASKS.


## IMPLEMENT correction round 2 evidence

- Tasks T001–T031 are complete for implementation and Owner-procedure preparation. All V1–V12 executions are pending independent Architect review and Owner VALIDATE approval.
- Architect review findings R1a, R3a and R4a are addressed in this correction tree: the scope hook now calls the same native orchestration exercised by U3; error projection uses the pinned native read action and sanitizer signature while preserving ordinary field errors; the prepared Owner harnesses now include the requested identity, actor, redaction, concurrency and rollback assertions.
- Required toolchain observed and used: Node.js `v22.23.4`, npm `10.9.9`. The shell default was Node.js `v24.19.0` / npm `12.2.0`; permitted checks explicitly prepended the installed 22.23.4 path.
- `PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH" npm run test:unit`: PASS, 65 tests, 0 failed. Scripts, unit tsconfig and imports were inspected first; this runs TypeScript unit compilation and isolated Node tests only.
- `PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH" npm run typecheck`: PASS (`tsc --noEmit`).
- `PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH" npm run acceptance:compile`: PASS (`tsc -p tests/integration/tsconfig.json`). Owner harnesses were compiled only; no emitted integration file was executed.
- `git diff --check`: PASS. Full diff inspection and exact final commit/remote SHA verification remain delivery steps.
- Dependency delta review remains as previously recorded: `@strapi/strapi@5.67.0` is dev-only; the lockfile adds 1,502 package keys and changes no pre-existing locked versions. The 39 reported advisories (33 moderate, 6 high) remain for pre-release assessment; no unrelated dependency remediation was performed.
- No Strapi runtime, browser/HTTP acceptance, PostgreSQL, container, migration, SDK build, host installation, or V1–V12 execution was performed. These checks remain pending Owner execution after independent static approval.
- This correction tree's test evidence will be bound to the exact delivered source SHA in the Issue #3 checkpoint. Architect review and Owner approval remain pending.

### Architect correction following round 2

- Codex's round-2 evidence (65 isolated units, target Node 22.23.4, typecheck, acceptance compilation) applies to `28bde241e987dfd28658f82b84daf35991d178ee` only.
- Architect corrected native CM flat pagination query parameters; permission-checked nested attribute feedback against readable definition metadata and collapsed protected cross-record keys before grouping; routed definition/reparent conflict feedback to edited native roots; verified actual V1 host and baseline identity before Strapi load. Added isolated regression cases for the native page request and permission-safe error paths.
- Exact corrected SHA is recorded in Issue #3. Required unit/source checks for this correction are pending Owner execution; no Architect checks were executed. V1–V12 remain pending. No approval to validate or merge is implied.

## Owner development acceptance — 2026-12-21

Owner approved the focused acceptance scope and explicitly deferred remaining
extended dynamic scenarios until public release preparation. This supersedes
the pending execution schedule above for the development milestone only; it
does not mark unexecuted scenarios passed or waive the pre-release gate.
All 31 implementation/preparation tasks remain complete. See [Issue #3](https://github.com/itwebnet/strapi-plugin-commerce/issues/3)
for checkpoint evidence and [Issue #4](https://github.com/itwebnet/strapi-plugin-commerce/issues/4)
for outstanding release-blocking validation.

| Evidence | Result / binding |
|---|---|
| F002 build/preflight and V1 isolated copy, recovery dump, legacy baseline | PASS on runtime source `bc173aa50c3d7cd5512364f65d860f121e15a14c`; tarball SHA-256 `1366c3bbe3eb346726d481457554f04800eaebbf67b770db2759bcbf4e79677c`, copied host/DB under `.commerce-validation-f002.w9esmE`, port 1338 / PostgreSQL 17 port 55433 |
| V1 native schema/data preservation and repeat startup | PASS with corrected comparison source `e34a360e177d6de84ceb0343bd5f38dd540bc0a4`; unchanged F002 artifact, original baselines retained; exactly two nullable columns, no backfill, retained physical/logical state and idempotence |
| V1 exact public catalog comparison | PASS on unchanged runtime artifact; categories, products and detail DTOs match F001 capture. Native additive layout fields observed; subsequent normalized layout check not separately returned. |
| Native UI, list and label | Owner observed existing category value, empty-list conflict rejection, successful saving of compatible two-option list, native Design System controls, Department label, single-select `sportswear` save/reopen; UI correction source `f04a7e8662c814a36bfe95bbedd0192524e1f0af` with reported typecheck/unit PASS. |
| Full entry page navigation correction | `dd4825b60d2091b1c660fcc52a6fa5b3aa4d99f0`: 67/67 units, typecheck, SDK build/verify, pack/install PASS; native startup failed on incomplete view config. Corrected source `8944219bd706578fcb55b50ba4dc3994ba38c863`: Owner reported guarded rebuild/update/restart successful, then configured four existing views and verified full-page category link/navigation. Detailed final command log and artifact digest not supplied; no exact final unit count claimed. |
| Three-level editor, final source | Browser evidence: Synthetic Apparel draft Department = sportswear, Synthetic Shirt material = synthetic_cotton, SYN-APPAREL-M size = M with SKU, price, currency, stock and parent retained. Supported page editing observed; extended modal guard, other cases and fresh default configuration not separately exercised. |

V2–V12 are **partial or not run**, not full PASS. Release issue #4 identifies
unexecuted checks, including fresh install, all typed combinations, live scopes,
direct invalid writes, RBAC, list races and lifecycle/public regressions.
Previously deferred dependency advisory assessment and optional GraphQL checks
remain pending, as do npm publication and deployment. No ABS mutation or
production deployment. Original F001 validation environment and F002 recovery
snapshot retained. No merge authorization is inferred from development acceptance.
