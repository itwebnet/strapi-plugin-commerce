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

- [ ] T001 Verify Node.js `22.23.4` and npm `10.9.9` for the repository using `.nvmrc`, root `package.json`, and `services/strapi-host/package.json`; record actual versions in `specs/011-strapi-5-68-compatibility/quickstart.md` without changing the environment or project pins. Trace: FR-001, FR-013; SC-001, SC-006.

**Checkpoint**: Continue only when observed versions match the approved pins. Stop on unavailable or conflicting toolchains; do not substitute a system version.

## Phase 3: User Story 1 - Continue using Commerce on the target Strapi version (Priority: P1)

**Goal**: Update the bounded root and host dependency declarations and lockfiles to Strapi `5.68.0` and Design System `2.7.0`, preserving ordinary peer resolution and all unrelated pins.

**Independent Test**: Owner-run clean-host validation installs and starts the approved Commerce revision on Strapi `5.68.0` with normal peer enforcement, then checks applicable established catalog, administration, lifecycle, authorization, and public API acceptance scenarios.

### Implementation and prepared validation

- [ ] T002 [P] [US1] Update only the root `@strapi/strapi` development and peer pins to `5.68.0` and `@strapi/design-system` development and peer pins to `2.7.0` in `package.json`; preserve all other dependency declarations and peer enforcement. Trace: FR-002–FR-004, FR-012; SC-001, SC-002.
- [ ] T003 [P] [US1] Update only the validation host `@strapi/strapi` exact pin to `5.68.0` in `services/strapi-host/package.json`; keep host configuration and unrelated dependency pins unchanged. Trace: FR-002–FR-004, FR-012; SC-001.
- [ ] T004 [P] [US1] Regenerate and review the root dependency lock in `package-lock.json` from the approved `package.json` using Node `22.23.4`/npm `10.9.9` and ordinary peer resolution; reject force, legacy-peer-deps, overrides, and unexplained unrelated churn. Trace: FR-001–FR-004; SC-001.
- [ ] T005 [P] [US1] Regenerate and review the validation-host lock in `services/strapi-host/package-lock.json` from its approved manifest using Node `22.23.4`/npm `10.9.9` and ordinary peer resolution; reject bypass flags and unexplained unrelated churn. Trace: FR-001–FR-004; SC-001.
- [ ] T006 [US1] Inspect root and host resolved dependency metadata and both manifests/lockfiles for Strapi `5.68.0`, Design System `2.7.0` where applicable, aligned exact peers, no unresolved peer errors, and no unexplained duplicate Strapi framework/admin packages; record output in `specs/011-strapi-5-68-compatibility/quickstart.md`. Trace: FR-002–FR-004, FR-010; SC-001, SC-006.
- [ ] T007 [US1] Run the existing isolated root unit suite `npm run test:unit` after inspecting its script and dependencies; record actual result and exact full source SHA in `specs/011-strapi-5-68-compatibility/quickstart.md`, and stop if it invokes a live service, database, container, or runtime. Trace: FR-010–FR-011; SC-002, SC-006.
- [ ] T008 [US1] Run the permitted TypeScript/source check `npm run typecheck` after inspecting its script and separately run applicable source/document checks for the root and host lockfiles; record each result against the exact full SHA in `specs/011-strapi-5-68-compatibility/quickstart.md`. Do not invoke an aggregate command that includes prohibited checks. Trace: FR-010–FR-011; SC-001–SC-002, SC-006.
- [ ] T009 [US1] Prepare the Owner-run clean-install procedure in `specs/011-strapi-5-68-compatibility/quickstart.md` for the approved package on a verified clean isolated Strapi `5.68.0` host, including normal peer resolution, startup/plugin availability, representative established workflows, and targeted API/admin contract checks; do not execute it. Trace: FR-005, FR-008–FR-011; SC-001, SC-002, SC-004, SC-006.

**Checkpoint**: Root and host declarations/locks resolve to the approved versions under the pinned toolchain; permitted unit/source evidence is bound to the exact candidate SHA; Owner clean-install execution remains pending until later gates.

## Phase 4: User Story 2 - Upgrade an existing Commerce installation without losing state (Priority: P1)

**Goal**: Prove that a supported Strapi `5.67.0` Commerce state upgrades to `5.68.0` without unintended changes to Commerce or operator state, and stop safely on unknown or failed migration state.

**Independent Test**: Owner captures an approved pre-upgrade baseline in isolated VALIDATE, performs the approved-SHA update after all gates, inspects actual Strapi startup/schema activity, and compares all preservation invariants and targeted workflows with the baseline.

### Implementation and prepared validation

- [ ] T010 [US2] Review the approved `specs/011-strapi-5-68-compatibility/data-model.md`, `contracts/compatibility.md`, and `plan.md` against the proposed manifests/locks; preserve the documented no-new-Commerce-migration decision, Strapi schema-sync ownership, supported source bound (`5.67.0` only), and stop conditions. Trace: FR-005–FR-007; SC-003, SC-005.
- [ ] T011 [US2] Prepare the Owner-run `5.67.0` baseline and `5.68.0` upgrade procedure in `specs/011-strapi-5-68-compatibility/quickstart.md`, covering logical/physical document identity and values, relationships, media IDs/associations/bytes, publication states, user/role/permission and operator settings, slug reservations, and Feature 009/010 markers; specify evidence capture before and after without executing runtime or database work. Trace: FR-006–FR-010; SC-003, SC-005–SC-006.
- [ ] T012 [US2] Prepare Owner-run checks in `specs/011-strapi-5-68-compatibility/quickstart.md` for affected Content Manager relation authorization, Document Service update/lifecycle, public OpenAPI behavior, slug reservation/lifecycle, media retrieval, and failure handling by reusing applicable Feature 001–010 contracts and Feature 007 isolation procedures; identify only uncovered changed boundaries and do not execute checks. Trace: FR-008–FR-011; SC-002–SC-005.
- [ ] T013 [US2] Define scoped fixture and evidence cleanup in `specs/011-strapi-5-68-compatibility/quickstart.md`: record exact synthetic fixture/upload identities, retain review evidence, remove only run-owned fixtures after capture, verify removal, and stop/report exact leftovers when ownership is uncertain; never reset/prune environment data or remove volumes. Trace: FR-006, FR-010–FR-011; SC-003, SC-005–SC-006.

**Checkpoint**: The supported source state, migration ownership, preservation baseline, failure stop conditions, and narrowly scoped cleanup evidence are explicit. Owner upgrade execution remains pending Architect static approval and exact-revision unit/source gates.

## Phase 5: User Story 3 - Keep compatibility evidence and ownership clear (Priority: P2)

**Goal**: Maintain traceable evidence for all requirements, distinguish inspected/source/unit/runtime results and owners, and prevent compatibility claims before required checks finish.

**Independent Test**: Architect and Owner can inspect the exact delivered source SHA and determine for each FR/SC the artifact or acceptance evidence, responsible party, execution state, and any blocker without treating an unrun check as passing.

### Cross-cutting evidence and review

- [ ] T014 [US3] Record each inspected artifact, executed unit/source check, pending Owner check, environment/config identity, observed framework migration activity, preservation delta, fixture cleanup result, failure, and exact full source SHA in `specs/011-strapi-5-68-compatibility/quickstart.md`; label status only from actual returned evidence. Trace: FR-009–FR-011; SC-001–SC-006.
- [ ] T015 [US3] Review `specs/011-strapi-5-68-compatibility/tasks.md` and the complete feature-document diff against approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/compatibility.md`, `quickstart.md`, project instructions, and applicable Engineering Standards; check traceability, dependency order, stop conditions, task format, no scope expansion, and no redundant scenarios, then deliver only the authorized TASKS revision for Architect review. Trace: FR-001–FR-013; SC-001–SC-006.

**Checkpoint**: Stop for independent Architect TASKS review. Do not start IMPLEMENT until required findings are resolved and Owner approval is recorded.

## Requirement Traceability

| Requirement | Task coverage |
|---|---|
| FR-001 | T001, T004–T005 |
| FR-002 | T002–T003, T006 |
| FR-003 | T002–T006 |
| FR-004 | T002–T006 |
| FR-005 | T009 |
| FR-006 | T011, T013 |
| FR-007 | T010–T011 |
| FR-008 | T009, T012 |
| FR-009 | T009, T011–T012, T014–T015 |
| FR-010 | T006–T009, T011, T014–T015 |
| FR-011 | T007–T009, T011–T013, T015 |
| FR-012 | T002–T003, T015 |
| FR-013 | T001, T015 |
| SC-001 | T001–T009 |
| SC-002 | T007–T009, T012 |
| SC-003 | T011, T013, T015 |
| SC-004 | T009, T012 |
| SC-005 | T010–T013, T015 |
| SC-006 | T001, T006–T009, T011, T014–T015 |

## Dependencies and Execution Order

- **T001** is the prerequisite for all dependency and lockfile work; version mismatch blocks the stage.
- **T002 and T003** can be prepared independently after T001 because they change separate manifests.
- **T004** depends on T002; **T005** depends on T003. T006 depends on both manifest/lockfile pairs.
- **T007–T008** depend on the complete candidate dependency set and are Codex implementation gates for a later authorized stage; execution is not part of TASKS.
- **T009** depends on T002–T008 and prepares (but does not run) the independent clean-install acceptance.
- **T010** depends on the approved design artifacts and candidate dependency diff. T011–T013 depend on T010 and define the later Owner upgrade and evidence procedures.
- **T014–T015** follow all story tasks so evidence recording and review cover the complete proposed work.
- US1 and US2 dependency changes may be developed as separate logical increments, but Owner dynamic validation for either is blocked until Architect static approval and exact-SHA unit/source gates.

## Parallel Opportunities

- T002 and T003: separate root and host manifests after T001.
- T004 and T005: separate lockfiles after their corresponding manifests are fixed.
- T009's clean-install procedure and T011–T013's upgrade/evidence procedures can be drafted independently once the approved contracts and candidate scope are fixed.
- No parallel dynamic validation is implied; DEV/VALIDATE identity and data ownership must be checked under Feature 007 procedures before Owner execution.

## Implementation Strategy

1. Verify the pinned Node/npm toolchain (T001).
2. Update only the approved root/host Strapi and Design System pins, then align both lockfiles (T002–T005).
3. Confirm ordinary dependency resolution and run only authorized isolated unit/source checks for the exact revision (T006–T008).
4. Prepare clean-install and retained-installation Owner procedures with contract-focused checks and scoped cleanup (T009–T013).
5. Complete evidence traceability and deliver for Architect review (T014–T015).
6. Stop. TASKS approval is required before IMPLEMENT; Owner VALIDATE remains gated after implementation and Architect review.

## Notes

- `[P]` marks only the independent manifest edits (T002–T003) and their separate lockfile regeneration tasks (T004–T005), subject to the dependencies stated above.
- Plan records no new Commerce migration based on release-diff review. Owner upgrade evidence must still capture actual Strapi startup/schema activity and prove preservation; this does not assert framework schema sync is a no-op.
- Existing contract and acceptance artifacts are reused. Do not repeat broad Feature 001–010 checks without evidence that the Strapi version update affects that boundary.
- Do not modify ABS, VPB, application code, Node/npm pins, unrelated dependency versions, environment configuration, or operational data under this task plan.
