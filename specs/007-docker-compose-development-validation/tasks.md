# Tasks: Docker Compose Development and Validation

**Input**: Approved design documents in `specs/007-docker-compose-development-validation/` at PLAN SHA `a923416f3443ae5cfa0a736a44a4efa007e6bd45`.

**Prerequisites**: Approved `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/operations.md`, `quickstart.md`, and requirements checklist.

**Scope**: These tasks implement only the approved local Commerce DEV and VALIDATE workflow. They do not authorize changes to ABS, PROD, old test hosts, product code, or existing data. Every task remains unchecked until its stated work and verification are complete.

**Validation boundary**: Codex may prepare checks, run isolated unit tests and individually inspected static/source checks during IMPLEMENT, and must not run Compose, containers, package/runtime acceptance, browser, or other dynamic checks. Owner runs the dynamic tasks only after Architect static approval and required exact-revision unit/source checks. Those Owner tasks remain open until actual results are returned and reviewed.

## Phase 1: Setup — reproducible Strapi host and toolchain

**Purpose**: Establish exact toolchain pins and a deterministic host foundation before either environment is implemented.

- [ ] T001 Pin Node.js 22.23.4 and one exact compatible npm version in `services/strapi-host/Dockerfile`, and add a version guard for both. Preserve and verify the existing Commerce root pins for `@strapi/sdk-plugin` 6.1.1 and TypeScript 5.9.3 in `package.json` and `package-lock.json`; pin Strapi 5.67.0 and React/React DOM 18.3.1 in `services/strapi-host/package.json` and `services/strapi-host/package-lock.json`.
- [ ] T002 Create the reproducible Strapi 5 host manifest, configuration, and lockfile in `services/strapi-host/package.json`, `services/strapi-host/package-lock.json`, and `services/strapi-host/config/`; verify all host dependencies install only from the committed lockfile and do not alter the Commerce root `package-lock.json`.
- [ ] T003 Add separate non-secret DEV/VALIDATE environment templates and ignore rules in `services/strapi-host/env/dev.compose.env.example`, `services/strapi-host/env/validate.compose.env.example`, and `.gitignore`; document the external owner-only secret paths and required `0700` directory/`0600` file permissions in `specs/007-docker-compose-development-validation/quickstart.md` without adding real values to Git.

## Phase 2: Foundational — shared safety and command invariants

**Purpose**: Make required configuration, startup, identity, and host-port guards available before the environment workflows are completed.

- [ ] T004 Document the Owner's read-only pre-start inventory for occupied ports `127.0.0.1:13477` and `127.0.0.1:13478` and existing Compose project/volume identity conflicts in `specs/007-docker-compose-development-validation/quickstart.md`; require stopping for Owner direction on any conflict and prohibit stopping, changing, or inspecting secret values from old hosts, ABS, or PROD.
- [ ] T005 Record Docker Compose 2.20 or later as the minimum for the planned `up --wait` command, and record the exact permitted source-only verification commands and expected file-level assertions in `specs/007-docker-compose-development-validation/quickstart.md`; the checks must not invoke Docker, containers, package/runtime acceptance, or destructive operations.

## Phase 3: User Story 1 — DEV source-linked browser loop (Priority: P1)

**Goal**: Start `commerce-dev`, automatically build/link Commerce changes, and restart Strapi only after successful package publication so a contributor can inspect the result in a browser.

**Independent Test**: Owner starts DEV after the gates, changes a tracked plugin source file, observes successful SDK/Yalc publication followed by Strapi restart and the expected browser result; a controlled build or publication failure produces no Strapi restart. PostgreSQL remains running and DEV data remains available.

- [ ] T006 [US1] Add the pinned Yalc tool to the deterministic DEV host manifest and lock in `services/strapi-host/package.json` and `services/strapi-host/package-lock.json`; record its exact version and make its executable available to the Commerce `npm run watch:link` process without changing the product package manifest.
- [ ] T007 [P] [US1] Before implementing any DEV restart supervisor, inspect the exact pinned `@strapi/sdk-plugin` 6.1.1 and Yalc source/CLI implementation and record in `specs/007-docker-compose-development-validation/research.md` the reliable successful-publication completion signal, its failure behavior, and the exact watcher boundary. If the source exposes no reliable signal that distinguishes successful Yalc publication from build/push failure, STOP this feature for independent Architect Review; do not implement a timer-only or log-string-only restart trigger.
- [ ] T008 [P] [US1] Create `compose.dev.yaml` for the independent `commerce-dev` project with the pinned Strapi host, Commerce source mount, exact PostgreSQL image `postgres:17.12-alpine3.24`, health dependency, DEV-only persistent database and media volumes, DEV env file, and exactly `127.0.0.1:13477` as its published Strapi endpoint; do not publish PostgreSQL.
- [ ] T009 [US1] Implement the DEV process supervisor and its successful-publication event handling in `services/strapi-host/scripts/dev-watch-and-restart.mjs` and `services/strapi-host/package.json`; consume the success signal established by T007, coalesce successful updates safely, and never restart Strapi after a failed build or Yalc push. Keep PostgreSQL outside the restart path.
- [ ] T010 [US1] Update DEV operator commands, purpose, persistence, browser steps, failure behavior, and Codex/Owner boundaries in `specs/007-docker-compose-development-validation/contracts/operations.md`, `specs/007-docker-compose-development-validation/quickstart.md`, `README.md`, and `AGENTS.md`; keep ABS `AGENTS.md` unchanged.
- [ ] T011 [US1] Prepare the DEV dynamic acceptance procedure in `specs/007-docker-compose-development-validation/quickstart.md` for Owner to verify first start, automatic successful update, browser result, failed-build/publish no-restart behavior, service logs, and retained DEV database/media; do not execute it as Codex.

## Phase 4: User Story 2 — isolated approved-SHA package validation (Priority: P1)

**Goal**: Build and verify an exact package from one approved committed SHA, activate VALIDATE only through that operation, and retain the last valid package for later starts.

**Independent Test**: Owner confirms ordinary first start is blocked without a valid installed artifact; runs one approved-SHA update command; verifies source SHA, package identity, tarball SHA-256, installed-entry comparison, Strapi/plugin readiness; then stops/down-ups VALIDATE and confirms it reuses the retained artifact. DEV source changes do not alter VALIDATE.

- [ ] T012 [P] [US2] Create `compose.validate.yaml` for the independent `commerce-validate` project with its own host configuration, network, exact PostgreSQL image `postgres:17.12-alpine3.24`, database/media volumes, and exactly `127.0.0.1:13478` as the Strapi endpoint; PostgreSQL must have no host-published port and ordinary `up` must fail closed when no valid retained artifact exists.
- [ ] T013 [P] [US2] Implement `scripts/commerce-validate-update.sh` to accept one full approved 40-character SHA, verify repository identity and committed tree without touching the contributor worktree, export that commit to a task-owned temporary location, enforce the pinned Node/npm toolchain, run `npm ci`, build, `npm pack`, and calculate the tarball SHA-256.
- [ ] T014 [US2] Extend `scripts/commerce-validate-update.sh` and `services/strapi-host/` so one invocation installs the exact tarball, performs the Strapi host/admin build, compares installed metadata and server/admin entrypoints with the packed artifact, records non-secret provenance, restarts only the VALIDATE Strapi service, and returns success only after Strapi and Commerce plugin readiness checks pass.
- [ ] T015 [US2] Implement retained-package state and first-activation guard in `compose.validate.yaml`, `services/strapi-host/`, and `scripts/commerce-validate-update.sh`; the first start must require successful explicit update, subsequent `down`/`up` must reuse the saved artifact, and absent/invalid package state must block start without rebuilding from DEV or a working tree.
- [ ] T016 [US2] Add VALIDATE update input/output, failure, first-activation, later-start, and provenance semantics to `specs/007-docker-compose-development-validation/contracts/operations.md` and `specs/007-docker-compose-development-validation/quickstart.md`; align `README.md` and `AGENTS.md` links and confirm no watcher or Compose rule targets VALIDATE.
- [ ] T017 [US2] Prepare Owner dynamic checks in `specs/007-docker-compose-development-validation/quickstart.md` for invalid SHA, build/install/readiness failure, artifact/runtime identity, missing package startup block, down/up package retention, and proof that DEV changes cannot update VALIDATE; do not execute them as Codex.

## Phase 5: User Story 3 — isolation and data retention (Priority: P1)

**Goal**: Keep DEV and VALIDATE independently runnable with separate data, configuration, ports, networks, and persistent database/media state across ordinary operations.

**Independent Test**: Owner runs both environments concurrently, confirms separate loopback endpoints/networks/configuration/database/media volumes and no published PostgreSQL port, creates different synthetic records and media in each, then verifies IDs and media checksums through ordinary updates and stop/start/down/up.

- [ ] T018 [US3] Verify and enforce distinct project, network, env-file, database-volume, and uploads-volume names in `compose.dev.yaml` and `compose.validate.yaml`; ensure no volume or host data path refers to old test hosts, ABS, or PROD.
- [ ] T019 [US3] Add Owner-run isolation and persistence procedures to `specs/007-docker-compose-development-validation/quickstart.md` that compare per-environment synthetic record/document IDs and media SHA-256 across VALIDATE package update and each environment's stop/start and down/up; state that cleanup is excluded and needs separate Owner authorization.
- [ ] T020 [US3] Audit all normal commands and the Compose definitions in `compose.dev.yaml`, `compose.validate.yaml`, and `scripts/commerce-validate-update.sh` for volume-removal flags, prune/delete behavior, cross-project mounts, and host-port exposure; remove any path that can perform destructive cleanup or cross-environment state access.
- [ ] T021 [US3] Prepare Owner-run concurrent isolation, synthetic-data persistence, port-conflict, missing-config, and legacy-host non-interference checks in `specs/007-docker-compose-development-validation/quickstart.md`; do not launch or inspect existing hosts as Codex.

## Phase 6: Cross-cutting source verification and handoff

**Purpose**: Finish documentation consistency and permitted Codex verification, then leave all dynamic evidence for Owner after Architect approval.

- [ ] T022 Reconcile all public commands, service/file names, version pins, secret paths, first-start rules, and failure semantics across `README.md`, `AGENTS.md`, `specs/007-docker-compose-development-validation/contracts/operations.md`, and `specs/007-docker-compose-development-validation/quickstart.md`; confirm the 26-item requirements checklist at `specs/007-docker-compose-development-validation/checklists/requirements.md` remains covered without implying implementation or runtime completion.
- [ ] T023 Run isolated `npm run test:unit` and `npm run typecheck` with the repository's exact Node/npm toolchain and record actual results in `specs/007-docker-compose-development-validation/quickstart.md`; do not run aggregate or runtime-dependent commands.
- [ ] T024 Run individually inspected non-runtime checks, including `git diff --check`, source-only inspection of `compose.dev.yaml`, `compose.validate.yaml`, `services/strapi-host/`, and `scripts/commerce-validate-update.sh`, plus documentation/link checks; record actual results in `specs/007-docker-compose-development-validation/quickstart.md` without invoking Docker or containers.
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
- **User Story 1 (T006–T011)**: Depends on Setup/Foundation. T007 is a hard pre-implementation gate for T009. If its evidence finds no reliable success signal, stop at T007 and request Architect Review; do not proceed with T008/T009 or devise a timer/log-only substitute.
- **User Story 2 (T012–T017)**: Depends on the host foundation. T013 precedes T014 and T015. It may be developed independently of the DEV watcher after Foundation, but must preserve separate package state.
- **User Story 3 (T018–T021)**: Depends on T008 and T012 because its two Compose projects must exist to define and exercise isolation/persistence.
- **Cross-cutting (T022–T025)**: T022 follows command/file decisions from US1–US3. Codex source checks T023–T024 follow relevant changes and may precede dynamic checks. T025 cannot be executed before Architect review and Owner dynamic authorization.

### Story dependencies

- **US1 (P1)**: Independent after Phase 2, except T007 must pass before any Strapi restart supervisor work.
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
| T007–T008 | T006; these two tasks are independent of each other |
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

- After Foundation, US1 and US2 implementation can proceed independently, except T007 blocks the DEV restart supervisor specifically.
- After their respective Compose files exist, Owner scenario preparation tasks T011, T017, and T021 can be edited in parallel only if changes are coordinated in `quickstart.md`; otherwise execute them sequentially to avoid same-file conflicts.
- The README and AGENTS changes in T010 can be split by file after the public command contract is settled; no task may edit ABS documentation.

### Parallel execution examples

**US1** — after T006 completes, T007 (SDK/Yalc source inspection) and T008 (DEV Compose definition) can run concurrently because they change separate files. T009 remains blocked until T007 passes.

**US2** — after the shared host foundation, T012 (VALIDATE Compose definition) and T013 (approved-SHA package command) can run concurrently because they change separate files. T014 waits for both.

**US3** — no safe parallel pair is currently identified: T018 and T020 both review/edit the Compose definitions, while T019 and T021 both update `quickstart.md`. Run T018 → T019/T020 → T021 in a coordinated sequence to avoid same-file conflicts.

## Implementation strategy

Complete Setup/Foundation first. Implement US1's basic DEV host and watch path only after the T007 source-level signal gate passes. Implement US2 as a separate increment using the approved-SHA artifact contract. Complete US3 isolation and retention behavior across both projects. Run Codex unit/source checks only after affected changes are present. Deliver the exact remote IMPLEMENT SHA for Architect review; after static approval and exact-revision unit/source verification, Owner performs T025 dynamic validation. No stage is complete based on a prepared but unexecuted check.
