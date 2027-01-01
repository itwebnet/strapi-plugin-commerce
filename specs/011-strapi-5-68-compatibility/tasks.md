---
description: "Task list for Strapi 5.68.0 compatibility"
---

# Tasks: Strapi 5.68.0 Compatibility

**Input**: Owner-approved design documents in `specs/011-strapi-5-68-compatibility/`.

**Prerequisites**: Architect PASS and Owner approval recorded for `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/compatibility.md`, and `quickstart.md`.

**Stage boundary**: This file prepares later IMPLEMENT and Owner VALIDATE work. TASKS delivery does not authorize implementation, environment changes, test execution, runtime validation, cleanup, or advancement to IMPLEMENT. Stop after Architect review and Owner approval of TASKS.

**Tests**: IMPLEMENT may execute only isolated unit tests and individually inspected non-runtime source checks after its authorization. Owner-only clean-install, upgrade, integration, contract, database, E2E, and runtime acceptance checks remain unexecuted until Architect static approval and successful required exact-revision unit/source checks.

**Organization**: Tasks follow the three user stories in `spec.md`. Version pin/lockfile work is grouped under the clean-install story; preservation and upgrade proof under the retained-installation story; evidence and review gates under the evidence story.

## Phase 1: Setup

**Purpose**: No branch, worktree, clone, environment, infrastructure, or test-resource setup is required. Keep this feature limited to the approved Commerce dependency surface.

## Phase 2: Foundational

**Purpose**: Confirm the exact project toolchain before dependency or lockfile work. No implementation task may proceed if this gate fails.

- [x] T001 Verify Node.js `22.23.4` and npm `10.9.9` for the repository using `.nvmrc`, root `package.json`, and `services/strapi-host/package.json`; activate the installed pinned NVM toolchain for the permitted commands only, and record actual versions in `specs/011-strapi-5-68-compatibility/quickstart.md`; do not change global defaults or project pins. Trace: FR-001, FR-013; SC-001, SC-006.

**Checkpoint**: Continue only when observed versions match the approved pins. Stop on unavailable or conflicting toolchains; do not substitute a system version.

## Phase 3: User Story 1 - Continue using Commerce on the target Strapi version (Priority: P1)

**Goal**: Update the bounded root and host dependency declarations and lockfiles to Strapi `5.68.0` and Design System `2.7.0`, preserving ordinary peer resolution and all unrelated pins.

**Independent Test**: Owner-run clean-host validation installs and starts the approved Commerce revision on Strapi `5.68.0` with normal peer enforcement, then checks applicable established catalog, administration, lifecycle, authorization, and public API acceptance scenarios.

### Implementation and prepared validation

- [x] T002 [P] [US1] Update only the root `@strapi/strapi` development and peer pins to `5.68.0` and `@strapi/design-system` development and peer pins to `2.7.0` in `package.json`; preserve all other dependency declarations and peer enforcement. Trace: FR-002–FR-004, FR-012; SC-001, SC-002.
- [x] T003 [P] [US1] Update only the validation host `@strapi/strapi` exact pin to `5.68.0` in `services/strapi-host/package.json`; keep host configuration and unrelated dependency pins unchanged. Trace: FR-002–FR-004, FR-012; SC-001.
- [x] T004 [P] [US1] Regenerate and review the root lockfile in `package-lock.json` from the approved `package.json` with Node `22.23.4`/npm `10.9.9` and ordinary peer resolution. Keep the resolved graph minimal: preserve existing transitive versions that satisfy the target graph and change only versions required by target constraints; reject force, legacy-peer-deps, overrides, and unrelated range-refresh churn. Trace each retained version change to a manifest/peer constraint or required deduplication. Trace: FR-001–FR-004; SC-001.
- [x] T005 [P] [US1] Regenerate and review the validation-host lockfile in `services/strapi-host/package-lock.json` from its approved manifest with Node `22.23.4`/npm `10.9.9` and ordinary peer resolution. Keep the resolved graph minimal and preserve compatible existing transitive versions; require host `semver` `7.8.6` for the Strapi `5.68.0` dependency graph, and explain any deduplication (including removal of a nested copy) with the resulting dependency paths. Reject bypass flags and unrelated range-refresh churn. Trace: FR-001–FR-004; SC-001.
- [x] T006 [US1] Install the approved root and validation-host dependency graphs using the pinned Node/npm toolchain and ordinary peer resolution, then inspect actual `node_modules` and manifests/lockfiles for Strapi `5.68.0`, Design System `2.7.0` where applicable, aligned exact peers, no unresolved peer errors, and no unexplained duplicate Strapi framework/admin packages. Record commands and observed versions/output in `specs/011-strapi-5-68-compatibility/quickstart.md`; do not mark this task complete based on lockfile-only resolution. Trace: FR-001–FR-004, FR-010; SC-001, SC-006.
- [x] T006a [US1] Update the nine failing isolated unit-test fixtures/mocks identified in the investigation to satisfy the existing slug contracts and required mock boundaries; preserve every existing test assertion and change no production code. Trace: FR-008–FR-011; SC-002, SC-004.
- [x] T007 [US1] Run the existing isolated root unit suite `npm run test:unit` only after T006 and T006a, inspecting its script/dependencies first; record the actual result and tested source-tree identity (bind to the delivered full commit SHA at T015) in `specs/011-strapi-5-68-compatibility/quickstart.md`. Keep this task open on any failing test, and stop if it invokes a live service, database, container, or runtime. Trace: FR-010–FR-011; SC-002, SC-006.
- [x] T008 [US1] Run the permitted TypeScript/source check `npm run typecheck` only after T006 confirms the target packages are actually installed; record each result against the tested source-tree identity (bind to the delivered full commit SHA at T015) in `specs/011-strapi-5-68-compatibility/quickstart.md`. Keep this task open on failure. Separately run applicable source/document checks for root and host lockfiles; do not invoke an aggregate command that includes prohibited checks. Trace: FR-010–FR-011; SC-001–SC-002, SC-006.
- [x] T009 [US1] Prepare the Owner-run clean-install procedure in `specs/011-strapi-5-68-compatibility/quickstart.md` for the approved package on a verified clean isolated Strapi `5.68.0` host, including normal peer resolution, startup/plugin availability, representative established workflows, and targeted API/admin contract checks; do not execute it. Trace: FR-002–FR-004, FR-008–FR-011; SC-001, SC-002, SC-004, SC-006.

**Checkpoint**: Root and host declarations/locks resolve to the approved versions under the pinned toolchain; permitted unit/source evidence is bound to the tested candidate tree and delivered SHA at T015; Owner clean-install execution remains pending until later gates.

## Phase 4: User Story 2 - Upgrade an existing Commerce installation without losing state (Priority: P1)

**Goal**: Prove that a supported Strapi `5.67.0` Commerce state upgrades to `5.68.0` without unintended changes to Commerce or operator state, and stop safely on unknown or failed migration state.

**Independent Test**: Owner captures an approved pre-upgrade baseline in isolated VALIDATE, performs the approved-SHA update after all gates, inspects actual Strapi startup/schema activity, and compares all preservation invariants and targeted workflows with the baseline.

### Implementation and prepared validation

- [x] T010 [US2] Review the approved `specs/011-strapi-5-68-compatibility/data-model.md`, `contracts/compatibility.md`, and `plan.md` against the proposed manifests/locks; preserve the documented no-new-Commerce-migration decision, Strapi schema-sync ownership, supported source bound (`5.67.0` only), and stop conditions. Trace: FR-005–FR-007; SC-003, SC-005.
- [x] T011 [US2] Prepare the Owner-run `5.67.0` baseline and `5.68.0` upgrade procedure in `specs/011-strapi-5-68-compatibility/quickstart.md`, covering logical/physical document identity and values, relationships, media IDs/associations/bytes, publication states, user/role/permission and operator settings, slug reservations, and Feature 009/010 markers; specify evidence capture before and after without executing runtime or database work. Trace: FR-005–FR-010; SC-003, SC-005–SC-006.
- [x] T012 [US2] Prepare Owner-run checks in `specs/011-strapi-5-68-compatibility/quickstart.md` for affected Content Manager relation authorization, Document Service update/lifecycle, public OpenAPI behavior, slug reservation/lifecycle, media retrieval, and failure handling by reusing applicable Feature 001–010 contracts and Feature 007 isolation procedures; identify only uncovered changed boundaries and do not execute checks. Trace: FR-003–FR-004, FR-008–FR-011; SC-002–SC-005.
- [x] T013 [US2] Define scoped fixture and evidence cleanup in `specs/011-strapi-5-68-compatibility/quickstart.md`: record exact synthetic fixture/upload identities, retain review evidence, remove only run-owned fixtures after capture, verify removal, and stop/report exact leftovers when ownership is uncertain; never reset/prune environment data or remove volumes. Trace: FR-006, FR-010–FR-011; SC-003, SC-005–SC-006.

**Checkpoint**: The supported source state, migration ownership, preservation baseline, failure stop conditions, and narrowly scoped cleanup evidence are explicit. Owner upgrade execution remains pending Architect static approval and exact-revision unit/source gates.

## Phase 5: User Story 3 - Keep compatibility evidence and ownership clear (Priority: P2)

**Goal**: Maintain traceable evidence for all requirements, distinguish inspected/source/unit/runtime results and owners, and prevent compatibility claims before required checks finish.

**Independent Test**: Architect and Owner can inspect the exact delivered source SHA and determine for each FR/SC the artifact or acceptance evidence, responsible party, execution state, and any blocker without treating an unrun check as passing.

### Cross-cutting evidence and review

- [x] T014 [US3] Record each inspected artifact, executed unit/source check, tested source-tree identity, and pending Owner check (including environment/config identity, framework migration activity, preservation delta and cleanup evidence to be recorded during VALIDATE) in `specs/011-strapi-5-68-compatibility/quickstart.md`; label status only from actual returned evidence. Trace: FR-009–FR-011; SC-001–SC-006.
- [ ] T015 [US3] Review the complete IMPLEMENT diff against approved SPEC/PLAN/TASKS, instructions and standards; verify that unit/source results match the delivered tree, commit/push and report the full local and remote SHA, pending checks and blockers. Stop for Architect static review and Owner approval before dynamic execution. Trace: FR-001–FR-013; SC-001–SC-006.

**Checkpoint**: T001–T015 are IMPLEMENT tasks only after TASKS approval. Stop after delivery for independent Architect static review and Owner authorization of VALIDATE.

## Phase 6: Owner VALIDATE (not Codex)

- [ ] T016 [US1] Owner executes the prepared T009 clean-install procedure on the verified isolated target at the approved SHA and configuration, verifies normal peer resolution, startup/plugin availability and applicable established workflows, and returns actual evidence. Trace: FR-001–FR-004, FR-008–FR-011; SC-001–SC-002, SC-004, SC-006.
- [ ] T017 [US2] Owner executes the prepared T011 upgrade from a verified supported 5.67.0 baseline to 5.68.0, captures actual startup/schema activity and compares all preservation invariants; stop on unknown source state or failed migration/startup and establish actual state before any retry or recovery. Trace: FR-005–FR-008, FR-010–FR-011; SC-003, SC-005–SC-006.
- [ ] T018 [US2] Owner executes the targeted T012 contract and behavior checks, including allowed/denied Content Manager relations, Document Service lifecycle, public API and error/visibility/sanitization behavior, slug reservation/lifecycle, media retrieval and approved failure-path checks on isolated state; reuse applicable evidence. Trace: FR-003–FR-004, FR-009–FR-011; SC-002, SC-004–SC-006.
- [ ] T019 [US2] Owner performs the scoped fixture cleanup prepared in T013, including after failure/interruption once evidence is captured; verifies removal, retains evidence and reports blocked cleanup without deleting shared or uncertain resources. Trace: FR-005–FR-006, FR-010–FR-011; SC-003, SC-006.
- [ ] T020 [US3] Architect reviews the returned exact-revision evidence and records actual results and evidence references in `specs/011-strapi-5-68-compatibility/quickstart.md`, classifying each required check as passed, failed or pending; Owner explicitly accepts VALIDATE only after mandatory checks and cleanup pass. No merge, release or deployment is implied. Trace: FR-009–FR-011, FR-013; SC-001–SC-006.

## Requirement Traceability

| Requirement | Task coverage |
|---|---|
| FR-001 | T001–T005, T016 |
| FR-002 | T002–T006, T009, T016 |
| FR-003 | T002–T006, T009, T012, T016, T018 |
| FR-004 | T002–T006, T009, T012, T016, T018 |
| FR-005 | T010–T011, T017, T019 |
| FR-006 | T010–T011, T013, T017, T019 |
| FR-007 | T010–T011, T017 |
| FR-008 | T006a, T009, T011–T012, T016–T017 |
| FR-009 | T009, T011–T012, T014–T016, T018, T020 |
| FR-010 | T006–T009, T006a, T011–T015, T016–T020 |
| FR-011 | T006a–T009, T011–T015, T016–T020 |
| FR-012 | T002–T003, T015 |
| FR-013 | T001, T015, T020 |
| SC-001 | T001–T009, T016, T020 |
| SC-002 | T006a–T009, T012, T016, T018, T020 |
| SC-003 | T010–T011, T013, T017, T019–T020 |
| SC-004 | T006a, T009, T012, T016, T018, T020 |
| SC-005 | T010–T013, T017–T018, T020 |
| SC-006 | T001, T006–T009, T011, T014–T020 |

## Dependencies and Execution Order

- **T001** is the prerequisite for all dependency and lockfile work; version mismatch blocks the stage.
- **T002 and T003** can be prepared independently after T001 because they change separate manifests.
- **T004** depends on T002; **T005** depends on T003. T006 depends on both manifest/lockfile pairs.
- **T006a** follows T006 and fixes only the identified isolated test fixtures/mocks. **T007** follows T006 and T006a; **T008** follows T006. Both checks use the installed target dependency set.
- **T009** depends on T002–T008 and prepares (but does not run) the independent clean-install acceptance.
- **T010** depends on the approved design artifacts and candidate dependency diff. T011–T013 depend on T010 and define the later Owner upgrade and evidence procedures.
- **T014–T015** follow T001–T013; delivery requires source/unit proof matching the delivered tree.
- **T016–T018** follow Architect static approval, successful required exact-revision unit/source checks and Owner approval of VALIDATE. T017 requires a verified 5.67.0 baseline; T018 uses the applicable verified isolated state.
- **T019** follows evidence capture for the applicable checks, including failures or interruptions; **T020** follows the returned results and verified cleanup. Any unresolved mandatory check or cleanup blocks acceptance.

## Parallel Opportunities

- T002 and T003: separate root and host manifests after T001.
- T004 and T005: separate lockfiles after their corresponding manifests are fixed.
- T009's clean-install procedure and T011–T013's upgrade/evidence procedures can be drafted independently once the approved contracts and candidate scope are fixed.
- No parallel dynamic validation is implied; DEV/VALIDATE identity and data ownership must be checked under Feature 007 procedures before Owner execution.

## Implementation Strategy

1. Verify the pinned Node/npm toolchain (T001).
2. Update only the approved root/host Strapi and Design System pins, then align both lockfiles (T002–T005).
3. Confirm ordinary dependency resolution and actual target installation (T006), correct the identified unit fixtures/mocks without changing assertions or production code (T006a), then run only authorized isolated unit/source checks for the exact revision (T007–T008).
4. Prepare clean-install and retained-installation Owner procedures with contract-focused checks and scoped cleanup (T009–T013).
5. Complete evidence traceability and deliver for Architect review (T014–T015).
6. Stop for Architect static review and Owner approval before VALIDATE. Owner executes T016–T019; Architect reviews evidence and Owner accepts T020. TASKS approval is required before T001.

## Notes

- `[P]` marks only the independent manifest edits (T002–T003) and their separate lockfile regeneration tasks (T004–T005), subject to the dependencies stated above.
- Plan records no new Commerce migration based on release-diff review. Owner upgrade evidence must still capture actual Strapi startup/schema activity and prove preservation; this does not assert framework schema sync is a no-op.
- Existing contract and acceptance artifacts are reused. Do not repeat broad Feature 001–010 checks without evidence that the Strapi version update affects that boundary.
- Do not modify ABS, VPB, application code, Node/npm pins, unrelated dependency versions, environment configuration, or operational data under this task plan.
