# Feature Specification: Strapi 5.68.0 Compatibility

**Feature Branch**: `feature/011-strapi-5-68-compatibility`

**Created**: 2027-01-01

**Status**: SPECIFY — Architect PASS / Owner APPROVED (`0f77ba03a5ca7998ccb1bcc60834332995a83de2`); CLARIFY — Architect PASS / Owner APPROVED (`5598cd9c22a90a809fa22dbbc5f662c28d0e5a8a`); PLAN — Architect PASS / Owner APPROVED (`7bd0c3b96cb1efcb863356edd2d1c3cb29161595`). IMPLEMENT was delivered at `b58fa0be2885fde6f67083b9ee697028c32c46a4`; unit/static evidence is recorded in `quickstart.md`. Architect review and Owner runtime validation remain pending.

**Input**: Owner decision and request: use Strapi 5.68.0 as the shared target for ABS, Commerce, and VPB; make Commerce compatible from Strapi 5.67.0 while preserving established Commerce contracts and operational data. Runtime installation/startup and applicable functionality checks will be performed during ABS F005 implementation without a separate Commerce runtime stand or duplicated checks. Validation of upgrading an existing Commerce database is deferred. SPECIFY must not change dependencies or application code, bypass peer dependencies, modify ABS or VPB, or run runtime/integration checks.

## Clarifications

### Session 2027-01-01

- No material ambiguities requiring Owner input were identified. The agreed target version, contract and data preservation, migration analysis during PLAN, validation boundaries, and evidence reuse are sufficiently specified; no new decisions were added.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Continue using Commerce on the target Strapi version (Priority: P1)

As a Commerce operator and administrator, I can install and use Commerce with Strapi 5.68.0 and retain the established catalog, administration, lifecycle, and integration behavior.

**Why this priority**: Strapi 5.68.0 is the Owner-selected shared target; Commerce must remain usable there without breaking the existing commercial product.

**Independent Test**: During ABS F005 implementation, install and start Commerce on the Strapi 5.68.0 host and assess applicable existing Commerce capabilities and public contracts using the existing acceptance criteria. Reuse applicable evidence from that work instead of repeating equivalent checks in a separate Commerce runtime stand. Until that evidence exists, runtime compatibility remains unverified.

**Acceptance Scenarios**:

1. **Given** the ABS F005 Strapi 5.68.0 implementation host and the approved Commerce package, **When** Commerce is installed and started during that implementation using supported dependencies, **Then** Commerce is available without bypassing peer dependency resolution; the result is recorded as ABS F005 validation evidence.
2. **Given** Commerce is available on Strapi 5.68.0, **When** an administrator performs the established catalog and commerce workflows, **Then** those workflows remain available with their existing behavior and authorization boundaries.
3. **Given** an external consumer uses a documented Commerce API, **When** it makes an existing request, **Then** routes, status behavior, response fields, meanings, and documented error behavior remain compatible.

### User Story 2 - Upgrade an existing Commerce installation without losing state (Priority: P1)

As an operator of an existing Commerce installation on Strapi 5.67.0, I can move it to Strapi 5.68.0 while retaining operator and commerce data and continuing supported operations.

**Why this priority**: Existing installations contain durable catalog and operational state that must survive the platform update.

**Independent Test**: The upgrade of an existing Commerce database is deferred and is not part of current validation. Its preservation behavior remains a requirement and must be assessed in a separately authorized validation stage before any claim that existing-database upgrade compatibility is verified.

**Acceptance Scenarios**:

1. **Given** a supported 5.67.0 installation contains Commerce entries and relationships, **When** an authorized future validation updates it to 5.68.0, **Then** logical identities, content, commercial values, relationships, and publication states are retained. This scenario is deferred and currently unverified.
2. **Given** an installation contains uploaded media, administrator accounts and permissions, and operator-maintained settings, **When** an authorized future validation updates it, **Then** those records, associations, access boundaries, and settings remain available with their established meaning. This scenario is deferred and currently unverified.
3. **Given** a future authorized upgrade validation reports a migration or startup failure, **When** the failure is handled, **Then** the outcome is not reported as a successful update, existing data is not deliberately discarded, and the actual state is established before retry or recovery. This failure path has not been exercised.

### User Story 3 - Keep compatibility evidence and ownership clear (Priority: P2)

As the Owner and reviewers, I can distinguish verified Strapi 5.68.0 compatibility from pending checks and understand exactly which source revision and existing Commerce contracts were assessed.

**Why this priority**: Compatibility must be established through the project review and validation gates, not inferred from a version declaration alone.

**Independent Test**: Review the revision-bound evidence against the compatibility requirements and confirm that static, unit, and Owner-run dynamic results are identified separately.

**Acceptance Scenarios**:

1. **Given** compatibility work is delivered for review, **When** the Owner or Architect inspects its evidence, **Then** the exact source revision, checked contracts, executed checks, pending checks, and responsible party are identifiable.
2. **Given** an Owner-run runtime or integration check has not completed, **When** compatibility status is reported, **Then** that check is marked pending and no runtime compatibility claim is made from static or unit evidence alone.

### Edge Cases

- An existing installation contains supported Commerce data but one or more Strapi-managed schema or data versions differ from assumptions; the update must not silently classify an unknown source state as supported.
- Strapi 5.68.0 requires changes to Strapi-managed persistence; their effect on Commerce data, plugin-owned schema, and operator state must be established before the upgrade is accepted.
- Dependency installation reports incompatible peer requirements; the package must not force, override, or suppress peer dependency checks to appear compatible.
- An update fails after some framework-managed changes may have applied; the actual database and application state must be inspected before any retry or recovery action.
- A capability or API behavior is not covered by an existing acceptance artifact; the gap must be made visible during planning and review rather than treated as implicitly compatible.
- Existing data includes drafts, published entries, media relations, unique values, historical reservations, or operator-created settings; preservation must account for each applicable established contract.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Commerce MUST support Strapi 5.68.0 as its single target Strapi version, replacing the current 5.67.0 target through the approved development and validation lifecycle.
- **FR-002**: Commerce MUST install and operate on Strapi 5.68.0 through ordinary supported dependency resolution; compatibility MUST NOT depend on bypassing, overriding, or suppressing peer dependency requirements.
- **FR-003**: The update MUST preserve all currently supported Commerce capabilities and their established user-visible behavior, including administration workflows, catalog management, lifecycle behavior, authorization boundaries, and documented integrations.
- **FR-004**: Existing documented public Commerce APIs MUST remain backward compatible: established routes, request behavior, response fields and meanings, visibility rules, pagination, status behavior, and error contracts MUST NOT be removed or incompatibly changed by this update.
- **FR-005**: The update MUST preserve existing Commerce content, logical identities, commercial values, relationships, media associations and bytes, publication states, and other operator-maintained persistent Commerce data, subject only to separately approved and explicitly specified transformations.
- **FR-006**: The update MUST preserve the established Commerce data model and its externally relied-upon schema semantics. Any required Strapi-managed schema evolution MUST be identified and shown to preserve Commerce data and contracts; this requirement does not assume that Strapi's internal schema remains byte-for-byte unchanged.
- **FR-007**: Before implementation is planned, the migration impact MUST be assessed for Strapi-managed schema, Commerce-owned schema, stored data, and seed/reference state. PLAN MUST define whether migrations are required; if required, it MUST identify supported source states, order, compatibility, preservation requirements, failure handling, and validation evidence. If none are required, PLAN MUST state that conclusion and its evidence.
- **FR-008**: Clean-host installation, startup, and applicable functionality MUST be evaluated during ABS F005 implementation on Strapi 5.68.0. Equivalent checks MUST NOT be duplicated in a separate Commerce runtime stand; applicable evidence MUST be referenced and bound to the exact source revision and environment. Validation of upgrading an existing 5.67.0 Commerce database is deferred and MUST remain explicitly pending until separately authorized and evidenced.
- **FR-009**: The compatibility evidence MUST include applicable existing feature specifications, API contracts, administration/lifecycle contracts, operations instructions, and acceptance criteria; established requirements MUST not be silently weakened to make the new version appear compatible.
- **FR-010**: Compatibility claims MUST identify the exact source revision and distinguish inspected artifacts, executed unit/source checks, pending checks, and Owner-run integration/runtime acceptance evidence.
- **FR-011**: Codex MUST NOT run runtime, integration, E2E, database-backed, or Owner-owned acceptance checks. The Owner may run required dynamic checks only after Architect static approval and successful required unit/source verification for the exact revision. For this feature, applicable Commerce runtime checks are coordinated with ABS F005; the existing-Commerce-database upgrade check is deferred. Deferred checks MUST NOT be recorded as passed.
- **FR-012**: This feature MUST NOT modify ABS or VPB, and MUST NOT include their dependencies, source, configuration, or operational data in the Commerce change.
- **FR-013**: SPECIFY MUST NOT change dependencies or application code. The feature MUST NOT advance beyond an applicable SDD stage without Architect review and Owner approval.

### Key Entities *(include if data involved)*

- **Commerce installation**: A Strapi host with the Commerce plugin, supported dependencies, configuration, and persistent Commerce state.
- **Commerce persistent state**: Commerce-owned records, stable logical identities, relations, commercial values, media links and files, publication state, and operator-maintained settings that exist before an upgrade.
- **Established Commerce contract**: A previously approved and documented capability, API, data-model meaning, lifecycle rule, administration boundary, or operating obligation that must remain valid after the update.
- **Compatibility evidence**: Revision-bound review and validation results showing which requirements were inspected or executed, by whom, and which checks remain pending.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: During ABS F005 implementation, the approved Commerce revision installs and starts on the Strapi 5.68.0 host with normal peer dependency enforcement and no unresolved compatibility failure; the exact revision and evidence are recorded. This criterion is pending until that validation is performed.
- **SC-002**: Applicable established Commerce capability acceptance scenarios are evaluated during ABS F005 implementation on Strapi 5.68.0 without duplicating equivalent checks; no existing capability is removed or silently downgraded. This criterion is pending until the applicable evidence is recorded.
- **SC-003**: For an approved representative 5.67.0 source state, the count of lost or unintentionally altered in-scope Commerce records, logical identities, commercial values, relationships, media associations/files, publication states, and operator settings after upgrade is zero. Validation is deferred and this criterion remains pending.
- **SC-004**: The number of incompatible changes to established public Commerce API routes, response fields/meanings, visibility rules, pagination behavior, and documented error behavior is zero.
- **SC-005**: Every migration applicable to the supported upgrade path has documented source-state bounds, preservation invariants, failure handling, and corresponding validation evidence; if there is no migration, the approved plan records the basis for that conclusion.
- **SC-006**: The final compatibility report binds results to the exact full source SHA, marks each required check as passed, failed, or pending, and contains no unrun check reported as successful.

## Compatibility Baseline and Migration Impact

- Current Commerce target: Strapi 5.67.0, as recorded in the repository README and existing Feature 001, 007, 009, and 010 artifacts.
- Target Strapi version: 5.68.0, selected by the Owner and confirmed as the current stable release when this specification was prepared.
- Runtime validation boundary: install/start and applicable functionality checks are performed during ABS F005 implementation. No separate Commerce runtime stand is required; equivalent checks are not repeated when ABS F005 evidence covers them.
- Deferred validation boundary: upgrading an existing Commerce database from 5.67.0 to 5.68.0, including data/schema preservation and migration failure behavior, is deferred. The underlying data-preservation requirements remain in force. No evidence currently establishes upgrade compatibility.
- Persistent state is in scope. This specification does not assume that Strapi 5.68.0 needs no schema/data migration; PLAN must assess framework-managed and Commerce-owned persistence and define the required compatibility and evidence.
- Applicable approved Engineering Standards: `itwebnet/engineering-standards` version 1.0.0, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`; applicable documents are `database-migrations.md`, `release-management.md`, and `deployment.md`.
- Project Constitution: Commerce Constitution version 1.0.0, from the source baseline `75a7ca5623f3bc9ea7038c912f5a357d6e683a5d`.

## Assumptions

- The target selection of Strapi 5.68.0 is final for this Commerce feature and is shared with ABS and VPB; those repositories remain outside this task.
- Existing Commerce feature specifications and contracts are authoritative for current supported behavior unless the Owner separately approves a change.
- Strapi 5.67.0 is the only existing upgrade source state in scope for this feature; additional source versions require an explicit later decision.
- PostgreSQL remains the initial validation platform under the Constitution; this feature does not claim compatibility with other databases.
- The SPECIFY delivery is a requirements artifact only. Dependency edits, application changes, migration implementation, and all dynamic checks belong to later approved stages.
- Required installation/startup and applicable functionality runtime evidence will be performed by the Owner during ABS F005 implementation after the applicable Architect review and unit/source gates. The Owner will provide the actual evidence for Architect evaluation. Existing Commerce database upgrade validation is deferred and requires separate authorization before execution. Until runtime evidence is reviewed, full runtime compatibility MUST NOT be claimed.
