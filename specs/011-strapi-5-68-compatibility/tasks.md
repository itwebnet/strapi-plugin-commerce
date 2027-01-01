---
description: "Task list for Strapi 5.68.0 compatibility"
---

# Tasks: Strapi 5.68.0 Compatibility

**Input**: Owner-approved design documents in `specs/011-strapi-5-68-compatibility/`.

**Prerequisites**: Architect PASS and Owner approval recorded for `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/compatibility.md`, and `quickstart.md`.

**Stage boundary**: This file prepares later IMPLEMENT and Owner VALIDATE work. TASKS delivery does not authorize implementation, environment changes, test execution, runtime validation, cleanup, or advancement to IMPLEMENT. Stop after Architect review and Owner approval of TASKS.

**Tests**: IMPLEMENT may execute only isolated unit tests and individually inspected non-runtime source checks after its authorization. Existing unit/source evidence is recorded for IMPLEMENT SHA `b58fa0be2885fde6f67083b9ee697028c32c46a4` and must not be rerun while relevant inputs are unchanged. Owner-only installation/startup and applicable contract/functionality checks run in ABS F005 DEV/VALIDATE only after Architect static review and Owner approval of the exact F011 SHA and successful mandatory unit/source gates. No separate Commerce runtime stand is used. Existing-Commerce-database upgrade and preservation checks are DEFERRED / PENDING.

**Organization**: Tasks follow the three user stories in `spec.md`. Version pin/lockfile work is grouped under the target-version installation story; data-preservation requirements and deferred existing-database upgrade status under the retained-installation story; evidence, ABS transfer gates, and final F011 acceptance under the evidence story.

## Phase 1: Setup

**Purpose**: No branch, worktree, clone, environment, infrastructure, or test-resource setup is required. Keep this feature limited to the approved Commerce dependency surface.

## Phase 2: Foundational

**Purpose**: Confirm the exact project toolchain before dependency or lockfile work. No implementation task may proceed if this gate fails.

- [x] T001 Verify Node.js `22.23.4` and npm `10.9.9` for the repository using `.nvmrc`, root `package.json`, and `services/strapi-host/package.json`; activate the installed pinned NVM toolchain for the permitted commands only, and record actual versions in `specs/011-strapi-5-68-compatibility/quickstart.md`; do not change global defaults or project pins. Trace: FR-001, FR-013; SC-001, SC-006.

**Checkpoint**: Continue only when observed versions match the approved pins. Stop on unavailable or conflicting toolchains; do not substitute a system version.

## Phase 3: User Story 1 - Continue using Commerce on the target Strapi version (Priority: P1)

**Goal**: Update the bounded root and host dependency declarations and lockfiles to Strapi `5.68.0` and Design System `2.7.0`, preserving ordinary peer resolution and all unrelated pins.

**Independent Test**: In ABS F005 after F011 static review, Owner approval, and mandatory unit/source gates, install/start the exact approved Commerce revision in ABS DEV and evaluate applicable established catalog, administration, lifecycle, authorization, and public API scenarios there, reusing equivalent evidence and not creating a separate Commerce runtime stand. This evidence permits ABS integration; it does not by itself accept F011.

### Implementation and prepared validation

- [x] T002 [P] [US1] Update only the root `@strapi/strapi` development and peer pins to `5.68.0` and `@strapi/design-system` development and peer pins to `2.7.0` in `package.json`; preserve all other dependency declarations and peer enforcement. Trace: FR-002–FR-004, FR-012; SC-001, SC-002.
- [x] T003 [P] [US1] Update only the validation host `@strapi/strapi` exact pin to `5.68.0` in `services/strapi-host/package.json`; keep host configuration and unrelated dependency pins unchanged. Trace: FR-002–FR-004, FR-012; SC-001.
- [x] T004 [P] [US1] Regenerate and review the root lockfile in `package-lock.json` from the approved `package.json` with Node `22.23.4`/npm `10.9.9` and ordinary peer resolution. Keep the resolved graph minimal: preserve existing transitive versions that satisfy the target graph and change only versions required by target constraints; reject force, legacy-peer-deps, overrides, and unrelated range-refresh churn. Trace each retained version change to a manifest/peer constraint or required deduplication. Trace: FR-001–FR-004; SC-001.
- [x] T005 [P] [US1] Regenerate and review the validation-host lockfile in `services/strapi-host/package-lock.json` from its approved manifest with Node `22.23.4`/npm `10.9.9` and ordinary peer resolution. Keep the resolved graph minimal and preserve compatible existing transitive versions; require host `semver` `7.8.6` for the Strapi `5.68.0` dependency graph, and explain any deduplication (including removal of a nested copy) with the resulting dependency paths. Reject bypass flags and unrelated range-refresh churn. Trace: FR-001–FR-004; SC-001.
- [x] T006 [US1] Install the approved root and validation-host dependency graphs using the pinned Node/npm toolchain and ordinary peer resolution, then inspect actual `node_modules` and manifests/lockfiles for Strapi `5.68.0`, Design System `2.7.0` where applicable, aligned exact peers, no unresolved peer errors, and no unexplained duplicate Strapi framework/admin packages. Record commands and observed versions/output in `specs/011-strapi-5-68-compatibility/quickstart.md`; do not mark this task complete based on lockfile-only resolution. Trace: FR-001–FR-004, FR-010; SC-001, SC-006.
- [x] T006a [US1] Update the nine failing isolated unit-test fixtures/mocks identified in the investigation to satisfy the existing slug contracts and required mock boundaries; preserve every existing test assertion and change no production code. Trace: FR-008–FR-011; SC-002, SC-004.
- [x] T007 [US1] Run the existing isolated root unit suite `npm run test:unit` only after T006 and T006a, inspecting its script/dependencies first; record the actual result and tested source-tree identity (bind to the delivered full commit SHA at T015) in `specs/011-strapi-5-68-compatibility/quickstart.md`. Keep this task open on any failing test, and stop if it invokes a live service, database, container, or runtime. Trace: FR-010–FR-011; SC-002, SC-006.
- [x] T008 [US1] Run the permitted TypeScript/source check `npm run typecheck` only after T006 confirms the target packages are actually installed; record each result against the tested source-tree identity (bind to the delivered full commit SHA at T015) in `specs/011-strapi-5-68-compatibility/quickstart.md`. Keep this task open on failure. Separately run applicable source/document checks for root and host lockfiles; do not invoke an aggregate command that includes prohibited checks. Trace: FR-010–FR-011; SC-001–SC-002, SC-006.
- [x] T009 [US1] Prepare the Owner-run ABS F005 procedure in `specs/011-strapi-5-68-compatibility/quickstart.md` for transferring the approved Commerce artifact after Architect static review, Owner approval, and successful mandatory exact-SHA unit/source gates; cover ordinary peer resolution, installation/startup/plugin availability, and applicable established workflows/contracts within ABS F005 DEV/VALIDATE, reuse equivalent evidence, and do not create or run a separate Commerce runtime stand. Trace: FR-002–FR-004, FR-008–FR-011; SC-001, SC-002, SC-004, SC-006.

**Checkpoint**: Root and host declarations/locks resolve to the approved versions under the pinned toolchain; completed unit/source evidence is bound to verified IMPLEMENT SHA `b58fa0be2885fde6f67083b9ee697028c32c46a4`; Owner transfer and ABS F005 installation/startup remain pending Architect static review, Owner approval, and the ABS stage gates.

## Phase 4: User Story 2 - Upgrade an existing Commerce installation without losing state (Priority: P1)

**Goal**: Preserve all existing Commerce data requirements and explicitly track the existing Strapi `5.67.0` Commerce database upgrade as DEFERRED / PENDING; do not infer database preservation from ABS F005 installation or functionality checks.

**Independent Test**: No existing Commerce database upgrade test is part of current F011 validation. The upgrade/preservation outcome remains DEFERRED / PENDING until separately authorized and evidenced. Existing data preservation requirements remain binding.

### Implementation and prepared validation

- [x] T010 [US2] Review the approved `specs/011-strapi-5-68-compatibility/data-model.md`, `contracts/compatibility.md`, and `plan.md` against the proposed manifests/locks; preserve the documented no-new-Commerce-migration decision, Strapi schema-sync ownership, supported source bound (`5.67.0` only), and stop conditions. Trace: FR-005–FR-007; SC-003, SC-005.
- [x] T011 [US2] Record in `specs/011-strapi-5-68-compatibility/quickstart.md` that existing Commerce database upgrade and before/after preservation checks are DEFERRED / PENDING; preserve the required logical/physical document, value, relation, media, publication, permission, setting, slug-reservation, and Feature 009/010 marker invariants; do not prepare an executable upgrade procedure or imply that ABS F005 checks cover it. Trace: FR-005–FR-010; SC-003, SC-005–SC-006.
- [x] T012 [US2] Map applicable Content Manager relation authorization, Document Service lifecycle, public API and sanitization, slug, media, and catalog behavior checks in `specs/011-strapi-5-68-compatibility/quickstart.md` to the ABS F005 implementation/VALIDATE flow and existing Feature 001–010 contracts; require evidence references and mark uncovered checks pending; do not create duplicate Commerce runtime checks or execute dynamic checks. Trace: FR-003–FR-004, FR-008–FR-011; SC-002–SC-005.
- [x] T013 [US2] Define in `specs/011-strapi-5-68-compatibility/quickstart.md` scoped cleanup for Owner-run ABS F005 checks: record exact synthetic fixture/upload identities, retain review evidence, remove only run-owned resources after capture, verify removal, and stop/report exact leftovers when ownership is uncertain; never reset/prune environment data or remove volumes. Do not create upgrade fixtures for the deferred existing-database scenario. Trace: FR-006, FR-010–FR-011; SC-003, SC-005–SC-006.

**Checkpoint**: Existing-data preservation requirements and migration ownership remain explicit. Upgrade of an existing Commerce database is DEFERRED / PENDING and is not authorized by ABS F005 validation. ABS F005 evidence may establish only installation/startup and applicable functionality checks actually covered there.

## Phase 5: User Story 3 - Keep compatibility evidence and ownership clear (Priority: P2)

**Goal**: Maintain traceable evidence for all requirements, distinguish inspected/source/unit/runtime results and owners, and prevent compatibility claims before required checks finish.

**Independent Test**: Architect and Owner can inspect the exact delivered source SHA and determine for each FR/SC the artifact or acceptance evidence, responsible party, execution state, and any blocker without treating an unrun check as passing.

### Cross-cutting evidence and review

- [x] T014 [US3] Record each inspected artifact, executed unit/source check, tested source-tree identity, and pending Owner check (including environment/config identity, framework migration activity, preservation delta and cleanup evidence to be recorded during VALIDATE) in `specs/011-strapi-5-68-compatibility/quickstart.md`; label status only from actual returned evidence. Trace: FR-009–FR-011; SC-001–SC-006.
- [x] T015 [US3] Review the complete IMPLEMENT diff against approved SPEC/PLAN/TASKS, instructions and standards; verify that unit/source results match the delivered tree, commit/push and report the full local and remote SHA, pending checks and blockers. Stop for Architect static review and Owner approval before dynamic execution. Trace: FR-001–FR-013; SC-001–SC-006.

**Checkpoint**: T001–T015 are IMPLEMENT tasks only after TASKS approval. Stop after delivery for independent Architect static review and Owner authorization of VALIDATE.

## Phase 6: Owner ABS F005 validation and F011 acceptance (not Codex)

- [ ] T016 [US1] After Architect static review and Owner approval of the exact F011 revision and successful mandatory unit/source gates, Owner transfers the Commerce artifact identified by full SHA to the approved ABS F005 DEV environment using the guarded approved-SHA procedure; verify artifact provenance, target identity, and ordinary peer dependency resolution, then install/start Commerce and record actual output with both Commerce and ABS SHAs in `specs/011-strapi-5-68-compatibility/quickstart.md`. Stop on any mismatch. This permits ABS integration only; it is not final Commerce F011 acceptance. Trace: FR-001–FR-004, FR-008–FR-011; SC-001, SC-006.
- [ ] T017 [US2] DEFERRED / PENDING — Do not upgrade an existing Commerce database from Strapi 5.67.0 as part of current F011 validation. Keep all existing-data preservation and migration/failure requirements open in `specs/011-strapi-5-68-compatibility/quickstart.md`; reopen this validation only after separate Owner authorization and a guarded supported source baseline. Do not mark as passed or use ABS F005 installation/functionality evidence as a substitute. Trace: FR-005–FR-008, FR-010–FR-011; SC-003, SC-005–SC-006.
- [ ] T018 [US1] During ABS F005 development, and in VALIDATE only after ABS's own stage/review gates, Owner checks applicable established Commerce functionality (authorization/admin, Document Service lifecycle, public API/sanitization, slug, media, and catalog workflows). For VALIDATE, transfer the exact reviewed Commerce SHA using the guarded approved-SHA procedure and verify artifact/environment identity. Map each result to existing Feature 001–010 contracts and ABS evidence in `specs/011-strapi-5-68-compatibility/quickstart.md`; reuse equivalent checks without duplication and report uncovered checks as pending. Trace: FR-003–FR-004, FR-008–FR-011; SC-002, SC-004, SC-006.
- [ ] T019 [US3] After each applicable Owner-run ABS F005 check, perform only scoped cleanup of exact run-owned fixtures/uploads per the owning ABS procedure; verify removal, retain required evidence in `specs/011-strapi-5-68-compatibility/quickstart.md`, and report exact leftovers and reason if ownership or cleanup is uncertain. Do not remove shared/operator data, databases, or volumes. No upgrade fixtures are created for T017 while deferred. Trace: FR-005–FR-006, FR-010–FR-011; SC-003, SC-006.
- [ ] T020 [US3] Architect reviews the exact-revision F011 and ABS evidence and records actual outcomes and references in `specs/011-strapi-5-68-compatibility/quickstart.md`; distinguish permission to integrate Commerce into ABS DEV/VALIDATE from final Commerce F011 acceptance. Owner acceptance of F011 remains pending until all currently required acceptance criteria are evidenced; T017 remains DEFERRED / PENDING and cannot be counted as passed. Do not claim full runtime or existing-database upgrade compatibility. No merge, release, or deployment is implied. Trace: FR-009–FR-011, FR-013; SC-001–SC-006.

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
| FR-008 | T006a, T009, T011–T012, T016–T018 |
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
- **T009** depends on T002–T008 and prepares (but does not run) the ABS F005 transfer/install and applicable evidence flow.
- **T010** depends on the approved design artifacts and candidate dependency diff. T011–T013 depend on T010 and record deferred upgrade, ABS functional evidence, and scoped cleanup.
- **T014–T015** follow T001–T013; delivery requires source/unit proof matching the delivered tree.
- **T016** follows Architect static review, Owner approval of the exact F011 revision, and successful mandatory exact-revision unit/source gates. It authorizes transfer to ABS F005 DEV for integration checks only; ABS VALIDATE use also requires ABS's own stage/review gates and the guarded approved-SHA procedure.
- **T018** follows T016 and the ABS-specific stage gates for any VALIDATE work. It checks applicable functions only, with no duplicate checks.
- **T017** remains DEFERRED / PENDING and is not a prerequisite to ABS DEV/VALIDATE integration checks, but it remains an open F011 data-preservation acceptance requirement. It cannot be marked PASS from other evidence.
- **T019** follows evidence capture for applicable ABS checks, including failures or interruptions; **T020** follows Architect review of returned exact-revision evidence and cleanup. ABS integration approval does not constitute final Commerce F011 acceptance. Final F011 acceptance and full compatibility claims remain blocked while mandatory acceptance evidence, including T017, is pending.

## Parallel Opportunities

- T002 and T003: separate root and host manifests after T001.
- T004 and T005: separate lockfiles after their corresponding manifests are fixed.
- T009's ABS F005 transfer/installation procedure and T011–T013's deferred-upgrade/evidence/cleanup documentation were prepared in parallel only where files were independent; all changes are now recorded.
- No parallel dynamic validation is implied; ABS DEV/VALIDATE identity and data ownership must be checked under the owning approved-SHA procedure before Owner execution.

## Implementation Strategy

1. Verify the pinned Node/npm toolchain (T001).
2. Update only the approved root/host Strapi and Design System pins, then align both lockfiles (T002–T005).
3. Confirm ordinary dependency resolution and actual target installation (T006), correct the identified unit fixtures/mocks without changing assertions or production code (T006a), then run only authorized isolated unit/source checks for the exact revision (T007–T008).
4. Prepare ABS F005 integration/installation, applicable contract mapping, deferred-upgrade status, and scoped cleanup procedures (T009–T013).
5. Complete evidence traceability and deliver for Architect review (T014–T015).
6. Stop for Architect static review and Owner approval before any ABS transfer. Owner executes T016/T018 and scoped T019 only after their gates. T017 remains DEFERRED / PENDING. Architect reviews evidence and Owner makes final F011 acceptance decision at T020 only when all required criteria are evidenced; ABS integration alone is not final acceptance. TASKS approval is required before T001.

## Notes

- `[P]` marks only the independent manifest edits (T002–T003) and their separate lockfile regeneration tasks (T004–T005), subject to the dependencies stated above.
- Plan records no new Commerce migration based on release-diff review. Existing Commerce database upgrade/preservation is DEFERRED / PENDING; no framework startup/schema or preservation evidence is claimed for that path.
- Existing contract and acceptance artifacts are reused. Do not repeat broad Feature 001–010 checks without evidence that the Strapi version update affects that boundary.
- Do not modify ABS, VPB, application code, Node/npm pins, unrelated dependency versions, environment configuration, or operational data under this task plan.
