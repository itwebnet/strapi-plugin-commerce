# Feature Specification: Docker Compose Development and Validation

**Feature Branch**: `feature/007-docker-compose-development-validation`

**Created**: 2026-12-22

**Status**: Draft — PLAN prepared, pending Architect review

**Input**: Owner request: organize a simple, reproducible Docker Compose workflow for developing and quickly checking Commerce changes and for validating a built Commerce package in an isolated Strapi environment. Keep environment data and configuration separate, provide simple start, stop, update and check operations, preserve data during ordinary updates, avoid manual Strapi/PostgreSQL process management, and retain the existing SDD and validation gates. Inspect Commerce instructions and infrastructure and ABS Compose read-only for reuse assessment. Do not select Compose file structure or implementation mechanisms before PLAN. Do not alter existing environments, data, ABS or PROD; do not start containers or run tests.

## Clarifications

### Session 2026-12-22

- Q: How should DEV reflect Commerce source changes in the running Strapi experience? → A: Automatically rebuild the plugin and update Strapi on source changes; contributors can check the result in a browser without manually reinstalling the package. Unit tests and typecheck remain separate checks; dynamic checks are Owner-run.
- Q: What data and lifecycle guarantees apply to VALIDATE? → A: VALIDATE has separate persistent databases and media storage; ordinary updates, stop, and restart retain data; cleanup requires separate permission.
- Q: How is a new Commerce package introduced into VALIDATE? → A: One explicit command builds the package from an approved SHA, updates Strapi, and checks readiness; source changes never update VALIDATE automatically.
- Q: Which documentation is required, and what is the ABS boundary? → A: Updating Commerce `AGENTS.md` is required and must cover environment purpose, commands, data, security, and Codex/Owner authority. ABS `AGENTS.md` is deferred to a separate ABS adaptation task; do not change ABS now.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Develop and quickly check Commerce (Priority: P1)

As a Commerce contributor, I can bring up a repeatable development environment and check a change through a small, clear set of operations, without manually starting or coordinating Strapi and PostgreSQL processes.

**Why this priority**: A working development loop is the primary day-to-day value of this feature.

**Independent Test**: On a cleanly prepared development setup, a contributor follows the documented development workflow to start the environment, make a Commerce change, perform the defined quick check and stop the environment. The required steps and outcomes are understandable without manually managing application or database processes.

**Acceptance Scenarios**:

1. **Given** a contributor has the documented prerequisites and DEV configuration, **When** they start the development workflow, **Then** Commerce and its required services become available through the documented workflow.
2. **Given** Commerce is running for development, **When** the contributor changes Commerce source, **Then** the plugin is automatically rebuilt and Strapi is updated so the contributor can inspect the result in a browser without manually reinstalling the package.
3. **Given** a contributor needs unit-test or typecheck results, **When** they invoke those checks, **Then** each remains a distinct check rather than being conflated with browser-based dynamic validation.
4. **Given** the development environment is running, **When** the contributor stops it using the documented operation, **Then** its services stop without removing its development data.

### User Story 2 - Validate a built package in isolation (Priority: P1)

As a contributor preparing a Commerce change for review, I can check the built package in a Strapi environment isolated from development state, so package validation does not depend on the development installation.

**Why this priority**: A separate package check provides evidence about the deliverable rather than only the development workspace.

**Independent Test**: The contributor follows the documented package-validation workflow from package build through the defined Strapi checks, and confirms that the validation environment uses its own configuration and data.

**Acceptance Scenarios**:

1. **Given** an approved source SHA is selected, **When** the contributor invokes the explicit VALIDATE package-update command, **Then** it builds the Commerce package from that SHA, updates Strapi with that package, and checks that the environment is ready.
2. **Given** DEV and VALIDATE are both started, **When** both are used or updated at the same time, **Then** each remains available on its own local endpoint and their configuration and data remain separate.
3. **Given** Commerce source changes after a VALIDATE update, **When** those changes are made, **Then** VALIDATE is not updated automatically.
4. **Given** the package update or readiness check fails, **When** the command reports its result, **Then** the package validation is not reported as successful and existing VALIDATE data is retained.
5. **Given** the package validation workflow completes, **When** the contributor reviews its documented result, **Then** they can distinguish package/readiness results from dynamic checks still owned by the Owner under the project's validation gates.

### User Story 3 - Update environments while retaining state (Priority: P1)

As a contributor, I can update an environment using a documented ordinary update operation and retain its existing data, without manually orchestrating Strapi or PostgreSQL.

**Why this priority**: Routine iteration must not unexpectedly destroy the data used to develop or validate Commerce.

**Independent Test**: With non-production synthetic data already present, the contributor performs the documented ordinary update and confirms the data remains available afterward; the contributor can also stop the environment without removing that data.

**Acceptance Scenarios**:

1. **Given** DEV or VALIDATE contains data, **When** an ordinary update is performed, **Then** that environment's database records and media files are retained.
2. **Given** VALIDATE is stopped and later restarted, **When** it becomes available, **Then** its database and media remain associated with VALIDATE and separate from DEV.
3. **Given** an update cannot complete, **When** the operation reports failure, **Then** it does not silently delete the environment's retained data.
4. **Given** cleanup would remove persistent environment data, **When** cleanup is requested, **Then** separate explicit permission is required before that destructive operation.

### Edge Cases

- Required environment configuration is absent or invalid; the workflow identifies the affected environment and prevents an ambiguous start or update.
- One environment is unavailable or fails to start; operations for the other environment do not use or alter the unavailable environment's configuration or data.
- The package build is absent or cannot be used for validation; the workflow reports that package validation did not complete.
- A service exits or fails its readiness check; the documented check does not report the environment as ready.
- Ordinary update and stop operations are distinguished from any future explicitly destructive reset or cleanup operation.
- An update fails after it begins; retained data remains available for recovery or subsequent investigation.
- A DEV source change must not trigger a VALIDATE package update; VALIDATE changes only through its explicit package-update command.
- The selected source revision for a VALIDATE package must be stated by approved SHA; an unspecified or unapproved SHA cannot be treated as an approved package update.
- DEV and VALIDATE are started or updated concurrently; neither operation can select the other's network, configuration, database, media storage, or host port.
- The requested host port is occupied; the environment does not start on another interface or silently claim a different port.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The project MUST provide a repeatable DEV workflow in which Commerce source changes automatically rebuild the plugin and update Strapi, allowing contributors to inspect the result in a browser without manually reinstalling the package.
- **FR-002**: The project MUST provide a separate VALIDATE workflow in which one explicit package-update command builds Commerce from an approved source SHA, updates Strapi with that package, and checks environment readiness.
- **FR-003**: DEV and VALIDATE MUST use separate environment configuration and separate persistent database and media data, such that operations in one do not read, overwrite, or delete the other's state.
- **FR-004**: Contributors MUST be able to start and stop each environment through documented, simple operations without manually managing Strapi or PostgreSQL processes.
- **FR-005**: Contributors MUST be able to perform documented ordinary lifecycle operations for each environment. Ordinary updates, stop, and restart MUST preserve that environment's existing database and media data.
- **FR-006**: The documented workflow MUST include a way to determine whether each environment is ready and whether its intended check completed successfully or failed.
- **FR-007**: Browser inspection of updated DEV behavior MUST be distinguished from unit tests, typecheck, VALIDATE package/readiness checks, and Owner-owned dynamic validation. Unit tests and typecheck remain separate checks; dynamic checks are run by the Owner under existing gates.
- **FR-008**: VALIDATE MUST use the built Commerce package produced from the approved SHA as the subject of its package check, rather than relying solely on source files from the development workspace. Source changes MUST NOT automatically update VALIDATE.
- **FR-009**: Missing configuration, an unavailable required service, or an absent/unusable package MUST produce an identifiable incomplete or failed operation and MUST NOT be reported as a successful check.
- **FR-010**: Normal start, stop, restart, and update operations MUST NOT remove environment database or media data. Any cleanup operation that removes data MUST be explicitly identified as destructive and require separate permission.
- **FR-011**: Environment configuration MUST be documented in a way that keeps DEV and VALIDATE values distinct and does not require secret values to be committed to the repository.
- **FR-012**: The workflow MUST preserve the project's Spec Kit lifecycle, independent Architect review and Owner approval between applicable stages, and the established division between Codex unit/source checks and Owner-run dynamic validation.
- **FR-013**: The workflow MUST NOT modify or depend on ABS or PROD state, and its normal use MUST be confined to the Commerce development and validation environments.
- **FR-014**: The required scope MUST include updating Commerce `AGENTS.md` to document DEV and VALIDATE purpose, commands, data, security rules, and Codex/Owner responsibilities. Updating ABS `AGENTS.md` is out of scope and belongs to a separate ABS adaptation task.
- **FR-015**: This specification does not choose Compose file structure, service topology, command names, persistence mechanism, port mapping, or the technical mechanisms for source-triggered DEV rebuild/update and approved-SHA VALIDATE package update. PLAN MUST evaluate only decisions necessary to satisfy the requirements and record their tradeoffs.
- **FR-016**: Each environment MUST have one documented operation for each applicable start, stop, status, and log-view action. VALIDATE package update MUST be one explicit operation; DEV source rebuild/update MUST be automatic. Routine operations MUST NOT require manually managing Strapi or PostgreSQL processes.
- **FR-017**: DEV and VALIDATE MUST be runnable simultaneously with distinct local endpoints, isolated service networks, separate configuration, and separate persistent database and media storage. Only local loopback access is required; PostgreSQL MUST NOT be publicly or host-network exposed.
- **FR-018**: Compatibility targets and their exact project pins MUST be documented and kept aligned with Commerce package/host lockfiles. The initial targets are Node.js 22.23.4, Strapi 5.67.0, `@strapi/sdk-plugin` 6.1.1, TypeScript 5.9.3, React/React DOM 18.3.1, and PostgreSQL 17. Runtime compatibility claims MUST remain pending Owner validation until validated.
- **FR-019**: Dynamic environment and persistence scenarios MUST use synthetic Commerce records and synthetic uploaded media only; data from existing test hosts, ABS, or PROD MUST NOT be required or copied.

### Key Entities

- **DEV environment**: The isolated working environment used to develop Commerce and perform quick checks, with its own configuration and data.
- **VALIDATE environment**: The isolated Strapi environment used to check a built Commerce package, with configuration and data separate from DEV.
- **Built Commerce package**: The package artifact that is the subject of the VALIDATE workflow.
- **Environment data**: Non-production state retained within one environment across ordinary stop, start, and update operations.
- **Environment configuration**: Values that determine how one environment runs, maintained separately from the other environment and protected from accidental publication of secrets.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a Commerce source change, a contributor can inspect the updated plugin behavior in the DEV browser without manually reinstalling the package or managing Strapi/PostgreSQL processes.
- **SC-002**: One explicit VALIDATE package-update command identifies an approved SHA, builds the Commerce package from it, updates Strapi, and reports readiness without automatically following later source changes.
- **SC-003**: Across ordinary update, stop, and restart workflows, all pre-existing synthetic database records and associated uploaded media remain available in the same environment; any cleanup that removes them requires separate permission.
- **SC-004**: The documented readiness and check outcomes unambiguously distinguish success, failure, and incomplete execution for each environment.
- **SC-005**: No prescribed normal workflow changes ABS or PROD state, and using DEV does not change VALIDATE state or vice versa.
- **SC-006**: The workflow documentation identifies which checks Codex may run and which dynamic checks remain Owner-owned under the established review gates.
- **SC-007**: Commerce `AGENTS.md` documents both environments' purpose, operations, data boundaries, security rules, and Codex/Owner authority; ABS `AGENTS.md` and ABS state remain unchanged by this feature.
- **SC-008**: A contributor can identify each normal lifecycle action in one documented operation, and both environments can be run concurrently using separate loopback-only Strapi endpoints without publishing PostgreSQL.
- **SC-009**: After each ordinary update, stop/restart, and start cycle, an Owner-created synthetic record retains its stable identifier and an Owner-uploaded synthetic media file retains identical bytes/checksum in its original environment.

## Assumptions

- The feature is for local Commerce development and package validation; it does not replace or alter production deployment.
- Synthetic data is sufficient for DEV and VALIDATE; private or production data is not required.
- Strapi and PostgreSQL are required service roles for the requested workflows. PostgreSQL is the project's initial validation database target.
- "Ordinary update" means a documented update that is not an explicit reset or data-deletion operation; automatic source-triggered plugin rebuild/update applies to DEV only, while VALIDATE package updates require one explicit command and an approved SHA.
- Both database records and uploaded media files are part of environment data that must be retained through ordinary lifecycle operations.
- The supported-version compatibility basis is the existing Commerce lockfile/package constraints and Feature 001 initial host target; version matching is documentary evidence until Owner validates the actual runtime.
- Synthetic Commerce records and synthetic uploads are sufficient for all planned environment/isolation/persistence checks; no pre-existing validation-host data is needed.
- Existing SDD and validation boundaries remain authoritative; this feature provides environment operations and does not authorize Codex to run integration, runtime, E2E, or other Owner-owned checks.

## Open Questions for PLAN

- Determine the technical mechanism for automatic DEV plugin rebuild and Strapi update, including how browser inspection observes the change without manual reinstall.
- Determine the smallest sufficient environment commands and exact readiness signal while preserving the explicit VALIDATE package-update command and approved-SHA guard.
- Determine how to build and hand off the approved-SHA package to isolated VALIDATE, while retaining its persistent database and media storage.
- Define the documentation details for Commerce `AGENTS.md`; do not modify ABS `AGENTS.md` in Feature 007.

## Research Context

- Commerce Feature 004 already assigns isolated unit/source checks to Codex and dynamic acceptance scenarios to the Owner after static review; this feature must preserve that boundary.
- Read-only inspection of ABS at `5335c3b0fb579f8868aeb6df1fd6030745d6ce47` found a Commerce Compose definition with distinct DB and uploads persistence, a Strapi readiness dependency on PostgreSQL, separate env configuration, and a development source mount with a dependency volume. These are reuse candidates for PLAN only, not selected architecture.
- ABS also has a separate environment described by a production-oriented Compose definition; no ABS production configuration or operations are in scope for this feature.
