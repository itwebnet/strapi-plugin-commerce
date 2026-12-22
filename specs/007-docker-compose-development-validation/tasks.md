# Tasks: Docker Compose Development and Validation

**Input**: Owner-corrected design documents in `specs/007-docker-compose-development-validation/` (original PLAN SHA `a923416f3443ae5cfa0a736a44a4efa007e6bd45`, superseded for DEV by Owner decision on 2026-12-22).

**Prerequisites**: Approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/operations.md`, `quickstart.md`, and requirements checklist.

**Scope**: These tasks implement only the approved local Commerce DEV and VALIDATE workflow. They do not authorize changes to ABS, PROD, old test hosts, product code, or existing data. Every task remains unchecked until its stated work and verification are complete.

**Validation boundary**: Codex may prepare checks, run isolated unit tests and individually inspected static/source checks during IMPLEMENT, and must not run Compose, containers, package/runtime acceptance, browser, or other dynamic checks. Owner runs the dynamic tasks only after Architect static approval and required exact-revision unit/source checks. Those Owner tasks remain open until actual results are returned and reviewed.

## Phase 1: Setup — reproducible Strapi host and toolchain

**Purpose**: Establish exact toolchain pins and a deterministic host foundation before either environment is implemented.

- [X] T001 Pin Node.js 22.23.4 and npm 10.9.9 in `services/strapi-host/Dockerfile`, with runtime version guards. Verified Commerce root pins `@strapi/sdk-plugin` 6.1.1 and TypeScript 5.9.3 in package manifest/lock; pinned Strapi 5.67.0 and React/React DOM 18.3.1 in host manifest/lock.
- [X] T002 Created the Strapi host manifest, config, and lock. `npm ci --no-audit --no-fund` completed using the host lock; root `package-lock.json` remained unchanged.
- [X] T003 Added separate non-secret DEV/VALIDATE templates and ignore rule; documented external owner-only paths and `0700`/`0600` permissions in quickstart without real values.

## Phase 2: Foundational — shared safety and command invariants

**Purpose**: Make required configuration, startup, identity, and host-port guards available before the environment workflows are completed.

- [X] T004 Documented Owner read-only port/project/volume identity preflight and conflict stop; prohibited touching old hosts, ABS, PROD, or secret values.
- [X] T005 Recorded Compose 2.22 minimum and permitted source-only verification commands/assertions; no Docker or runtime command is included in Codex checks.

## Phase 3: User Story 1 — DEV source-linked browser loop (Priority: P1)

**Goal**: Start `commerce-dev`, automatically rebuild the DEV image and replace Strapi only after successful image build so a contributor can inspect the result in a browser.

**Independent Test**: Owner starts DEV after the gates, changes a tracked plugin source file, observes successful Compose image build followed by Strapi recreation and the expected browser result; a controlled image build failure does not replace running Strapi. PostgreSQL remains running and DEV data remains available.

- [X] T006 [US1] Removed checkpoint-only Yalc dependency from host manifest/lockfile and unneeded PATH addition from Dockerfile; retained pinned host toolchain.
- [X] T007 [US1] Confirmed native Compose Watch rebuild success/failure sequencing from maintained documentation and Compose v2.22.0 source; recorded evidence in research. Historical Yalc gate was superseded by Owner approval.
- [X] T008 [US1] Created compose.dev.yaml with native develop.watch rebuild rules, excluded generated/secrets context, PostgreSQL health dependency, separate DB/media volumes and loopback 13477 only. No source mount shadows the installed package.
- [X] T009 [US1] Implemented cached DEV image build: Commerce SDK build/pack, exact tarball install, and Strapi admin build before image success. No Yalc or supervisor; Compose replaces Strapi only after successful image build. PostgreSQL is outside the rebuild path.
- [X] T010 [US1] Updated DEV operator commands, purpose, persistence, browser steps, failure behavior, and Codex/Owner boundaries in the operations contract, quickstart, README, and Commerce AGENTS.md; ABS instructions remain untouched.
- [X] T011 [US1] Prepared the Owner DEV dynamic acceptance procedure for first start, automatic update, browser result, failed-build no-replacement, logs and retained DB/media; did not execute it.

## Phase 4: User Story 2 — isolated approved-SHA package validation (Priority: P1)

**Goal**: Build and verify an exact package from one approved committed SHA, activate VALIDATE only through that operation, and retain the last valid package for later starts.

**Independent Test**: Owner confirms ordinary first start is blocked without a valid installed artifact; runs one approved-SHA update command; verifies source SHA, package identity, tarball SHA-256, installed-entry comparison, Strapi/plugin readiness; then stops/down-ups VALIDATE and confirms it reuses the retained artifact. DEV source changes do not alter VALIDATE.

- [X] T012 [US2] Created `compose.validate.yaml` for the independent VALIDATE project/config/network, exact PostgreSQL pin, retained DB/media/package-state volumes and loopback 13478 endpoint. PostgreSQL has no host port; entrypoint guard blocks ordinary start without valid retained package provenance.
- [X] T013 [US2] Implemented the exact-SHA update script with remote/repository, full commit, committed archive and Node/npm guards; builds and packs only `git archive` content without changing the contributor worktree, then records the tarball SHA-256.
- [X] T014 [US2] The update command installs that exact tarball, builds Strapi admin, compares package metadata and server/admin entrypoint bytes against the archive, records non-secret provenance, restarts only VALIDATE Strapi and waits for Compose health readiness.
- [X] T015 [US2] Implemented retained artifact/provenance and named dependency-volume state plus an entrypoint first-start guard. Ordinary down/up reuses installed package state; absent or invalid state blocks start and never builds from DEV/worktree.
- [X] T016 [US2] Documented VALIDATE input/output, failures, first activation, ordinary start, provenance, route readiness, artifact and package persistence. README/AGENTS link to the guide; no watcher targets VALIDATE.
- [X] T017 [US2] Prepared Owner checks for invalid SHA, package/build/readiness failures, artifact/runtime identity, first-start guard, down/up retention, and DEV isolation; did not execute them.

## Phase 5: User Story 3 — isolation and data retention (Priority: P1)

**Goal**: Keep DEV and VALIDATE independently runnable with separate data, configuration, ports, networks, and persistent database/media state across ordinary operations.

**Independent Test**: Owner runs both environments concurrently, confirms separate loopback endpoints/networks/configuration/database/media volumes and no published PostgreSQL port, creates different synthetic records and media in each, then verifies IDs and media checksums through ordinary updates and stop/start/down/up.

- [X] T018 [US3] Confirmed distinct Compose projects, default networks, external config paths, and project-scoped DB/uploads/package-state volumes. No legacy, ABS or PROD host data path is referenced.
- [X] T019 [US3] Added Owner isolation/persistence checks for distinct synthetic IDs and media hashes across package update, stop/start and down/up; destructive cleanup remains excluded and separately authorized.
- [X] T020 [US3] Inspected ordinary commands, Compose definitions and update script for volume-removal/prune behavior, cross-project mounts and port exposure. No normal destructive cleanup or cross-environment state path is present.
- [X] T021 [US3] Prepared concurrent isolation, synthetic-data, port-conflict, missing-config and legacy-host non-interference checks; did not launch or inspect existing hosts.

## Phase 6: Cross-cutting source verification and handoff

**Purpose**: Finish documentation consistency and permitted Codex verification, then leave all dynamic evidence for Owner after Architect approval.

- [X] T022 Reconciled public commands, names, pins, secret paths, first-start/failure semantics and links across README, AGENTS, operations contract and quickstart. Confirmed the requirements checklist remains 26/26 and dynamic completion is not claimed.
- [X] T023 Ran isolated `npm run test:unit` and `npm run typecheck` with Node 22.23.4/npm 10.9.9 and recorded actual results. Corrected the baseline-only unit fixture defect without changing product code; targeted test and full suite (121/121) passed. Typecheck passed.
- [X] T024 Ran individually inspected source/YAML/shell/JS, Git diff and documentation checks; recorded actual results. No Docker/container command was invoked.
- [ ] T025 Leave the Owner dynamic validation matrix in `specs/007-docker-compose-development-validation/quickstart.md` open until Architect static approval and exact-revision unit/source checks pass; Owner then runs Compose, DEV watch/browser, VALIDATE artifact/readiness, isolation, persistence, and error scenarios and returns unedited output for Architect evaluation.

## Requirement coverage

| Requirement | Implementing/preparation tasks |
|---|---|
| FR-001, SC-001 DEV automatic package/browser loop | T006–T011, T023, T025 |
| FR-002, FR-008, SC-002 approved-SHA package workflow | T012–T017, T025 |
| FR-003, FR-017, SC-005, SC-008 environment isolation | T004, T008, T012, T018–T021, T025 |
| FR-004, FR-005, FR-006, FR-016 lifecycle/readiness operations | T004, T008, T010, T012, T014–T016, T022, T025 |
| FR-007, FR-012, SC-006 verification ownership and gates | T010–T011, T016–T017, T022–T025 |
| FR-009 failure is not success | T007, T009, T012–T017, T021, T025 |
| FR-010, SC-003, SC-009 state retention and cleanup guard | T008, T012, T015, T018–T021, T025 |
| FR-011 separate secrets/configuration | T003–T004, T008, T012, T010, T016, T022 |
| FR-013, SC-007 ABS/PROD/legacy boundary | T004, T008, T012, T018, T020–T022, T025 |
| FR-014 README/AGENTS responsibility documentation | T010, T016, T022 |
| FR-015 approved PLAN architecture only | T001–T025; T007 is an explicit stop/review gate if its stated evidence is unavailable |
| FR-018 exact compatibility pins | T001–T002, T006, T008, T012, T023–T024 |
| FR-019 synthetic-only dynamic scenarios | T011, T017, T019, T021, T025 |

## Dependencies and execution order

### Phase dependencies

- **Phase 1 Setup**: T001 → T002 → T003. Toolchain and host lock precede environment files and services.
- **Phase 2 Foundational**: T004 and T005 depend on T001–T003; they block environment startup implementation.
- **User Story 1 (T006–T011)**: Depends on Setup/Foundation. T007 is a hard gate for T008/T009; stop if native rebuild sequencing cannot be established.
- **User Story 2 (T012–T017)**: Depends on the host foundation. T013 precedes T014 and T015. It may be developed independently of the DEV watcher after Foundation, but must preserve separate package state.
- **User Story 3 (T018–T021)**: Depends on T008 and T012 because its two Compose projects must exist to define and exercise isolation/persistence.
- **Cross-cutting (T022–T025)**: T022 follows command/file decisions from US1–US3. Codex source checks T023–T024 follow relevant changes and may precede dynamic checks. T025 cannot be executed before Architect review and Owner dynamic authorization.

### Story dependencies

- **US1 (P1)**: Independent after Phase 2, except T007 must pass before DEV Compose implementation.
- **US2 (P1)**: Independent after Phase 2 and reproducible host setup; no dependency on DEV runtime or package output.
- **US3 (P1)**: Depends on US1 and US2 Compose definitions to verify separation and per-environment persistence.

### Task dependencies

| Task | Depends on |
|---|---|
| T001 | None |
| T002 | T001 |
| T003 | T002 |
| T004–T005 | T003 |
| T006 | T001–T002 |
| T007–T008 | T006 for T007; T007 for T008 |
| T009 | T007 and T008; T007 must pass or implementation stops for Architect Review |
| T010 | T008–T009 |
| T011 | T010 |
| T012–T013 | T001–T003; these two tasks are independent of each other |
| T014 | T012–T013 |
| T015 | T012 and T014 |
| T016 | T014–T015 |
| T017 | T016 |
| T018 | T008 and T012 |
| T019 | T018 |
| T020 | T008, T012, T014–T015 |
| T021 | T019–T020 |
| T022 | T010, T016, T019–T021 |
| T023 | Relevant implementation tasks T001–T022; run only after the code under check is complete |
| T024 | Relevant implementation tasks T001–T022; run only after the source/docs under check are complete |
| T025 | T011, T017, T021, Architect static approval, and successful exact-revision unit/source checks |

### Parallel opportunities

- After Foundation, US1 and US2 implementation can proceed independently, except T007 blocks DEV implementation; execute sequentially.
- After their respective Compose files exist, Owner scenario preparation tasks T011, T017, and T021 can be edited in parallel only if changes are coordinated in `quickstart.md`; otherwise execute them sequentially to avoid same-file conflicts.
- The README and AGENTS changes in T010 can be split by file after the public command contract is settled; no task may edit ABS documentation.

### Parallel execution examples

**US1** — execute T006 → T007 → T008 → T009 sequentially.

**US2** — after the shared host foundation, T012 (VALIDATE Compose definition) and T013 (approved-SHA package command) can run concurrently because they change separate files. T014 waits for both.

**US3** — no safe parallel pair is currently identified: T018 and T020 both review/edit the Compose definitions, while T019 and T021 both update `quickstart.md`. Run T018 → T019/T020 → T021 in a coordinated sequence to avoid same-file conflicts.

## Implementation strategy

Complete Setup/Foundation first. Implement US1's basic DEV host and watch path only after the T007 native rebuild sequencing gate passes. Implement US2 as a separate increment using the approved-SHA artifact contract. Complete US3 isolation and retention behavior across both projects. Run Codex unit/source checks only after affected changes are present. Deliver the exact remote IMPLEMENT SHA for Architect review; after static approval and exact-revision unit/source verification, Owner performs T025 dynamic validation. No stage is complete based on a prepared but unexecuted check.
