# Implementation Plan: Strapi 5.68.0 Compatibility

**Branch**: `feature/011-strapi-5-68-compatibility` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

Update the plugin and validation-host dependency graphs from Strapi 5.67.0 to 5.68.0 through ordinary npm dependency resolution. The bounded dependency surface is the root plugin `@strapi/strapi` pin (development and peer dependency), root `@strapi/design-system` pin, and validation-host `@strapi/strapi` pin, with their corresponding lockfiles. Do not change Node/npm pins, unrelated dependency versions, build configuration, environment configuration, or application code unless a concrete incompatibility is reproduced and Architect/Owner approval authorizes that scope. No Commerce data migration is indicated by the release-diff review; Strapi remains the sole owner of its schema synchronization. Runtime installation/startup and applicable functionality checks are performed in the existing ABS F005 development and validation flow after the F011 static and unit/source gates. No separate Commerce runtime stand is created. Existing-Commerce-database upgrade validation is deferred.

## Technical Context

**Language/Version**: TypeScript; Node.js 22.23.4, npm 10.9.9 (project pins)

**Primary Dependencies**: Strapi `5.67.0` → `5.68.0`; Strapi Design System `2.6.0` → `2.7.0`; React 18.3.1; SDK Plugin 6.1.1

**Storage**: PostgreSQL; Strapi-managed content tables plus Commerce's Strapi-registered slug reservation model and Core Store migration markers

**Testing**: Ordinary npm dependency resolution, isolated unit suite (170/170 PASS), and typecheck PASS are already recorded for the verified IMPLEMENT SHA. After Architect static approval, the Owner transfers the approved Commerce artifact to ABS F005 DEV/VALIDATE and evaluates applicable installation/startup and functionality there. Existing-Commerce-database upgrade and preservation checks are deferred.

**Target Platform**: The Strapi 5.68.0 host used by ABS F005, with its existing DEV/VALIDATE environments and Owner-controlled guarded package synchronization. Commerce does not receive a separate runtime environment. PostgreSQL remains the initial validation platform per Constitution.

**Project Type**: Strapi plugin with a validation-host package graph; runtime validation is in ABS F005, not a separate Commerce host

**Performance Goals**: No new performance target; preserve existing documented behavior

**Constraints**: No peer override/bypass; exact project toolchain; no application or dependency scope expansion without evidence and approval; no Codex runtime/DB/integration execution; preserve operational state and existing contracts

**Scale/Scope**: One Strapi minor-version step, 5.67.0 to 5.68.0, in Commerce only

### Toolchain decision

The requested Node pin is `22.23.4` and npm pin is `10.9.9`, matching the host manifest and Feature 007 operations guide. No toolchain-dependent command or dependency installation was run during this corrective PLAN. Any future toolchain-dependent operation must explicitly activate and verify the project pins using the documented NVM workflow.

## Constitution Check

**Before research: PASS.** Scope is a single version-compatibility change. Existing API/data obligations remain authoritative. Standards revision is recorded below. Migration ownership and validation responsibilities are explicitly assigned. Project toolchain pins remain unchanged.

**After design: PASS with validation gates.** Strapi owns framework schema synchronization; Commerce-owned slug backfills and reservation state remain unchanged. No new migration engine or schema owner is introduced. Existing unit/source checks are Codex-run during implementation; database, runtime, integration, and acceptance checks remain Owner-run only after Architect static review and required source/unit gates. Persistent test environments are not reset or broadly cleaned.

Applicable approved Engineering Standards: `itwebnet/engineering-standards` v1.0.0, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`; applicable documents `database-migrations.md`, `release-management.md`, and `deployment.md`. Project Constitution: v1.0.0, source baseline `75a7ca5623f3bc9ea7038c912f5a357d6e683a5d`.

## Phase 0: Research

See [research.md](./research.md) for official 5.68.0 notes and source comparison, dependency/peer analysis, Commerce call sites, evidence boundaries, and migration assessment.

## Phase 1: Design

See [data-model.md](./data-model.md), [contracts/compatibility.md](./contracts/compatibility.md), and [quickstart.md](./quickstart.md). These describe preservation invariants, the unchanged public contract surface, and staged minimum-sufficient validation.

## Expected implementation change boundary

| Area | Expected change | Evidence / condition |
|---|---|---|
| Root `package.json` | `@strapi/strapi` dev/peer exact pin to 5.68.0; `@strapi/design-system` dev/peer exact pin to 2.7.0 | Strapi's v5.68.0 dependency update moves admin/design system to 2.7.0; exact peer must agree for normal resolution |
| Root `package-lock.json` | Regenerate consistently from approved root manifest under Node 22.23.4/npm 10.9.9 | Must not use force, legacy-peer-deps, overrides, or another toolchain |
| `services/strapi-host/package.json` | `@strapi/strapi` exact pin to 5.68.0 | Validation host must run the same target as plugin dev peer |
| `services/strapi-host/package-lock.json` | Regenerate consistently under pinned toolchain | No unrelated lockfile churn without explanation |
| Build/environment/configuration | No change expected | Revisit only if package/build evidence demonstrates a blocker and scope is approved |
| Commerce application code/schema/data migration | No change expected | Revisit only if a concrete release-diff incompatibility is reproduced and approved |
| ABS / VPB | No changes | Outside repository and scope |

**Peer policy**: preserve exact Strapi peer compatibility and ordinary npm resolution. Never use `--force`, `--legacy-peer-deps`, peer suppression, or package overrides to claim compatibility.

## Migration and operating decision

No Strapi 5.68.0 migration entry or change to Commerce schema/data migration code was found in the reviewed v5.67.0→v5.68.0 source comparison. No Commerce content type, field, relation, stored meaning, seed/reference state, or Commerce marker change is proposed. Feature 009/010 slug migration behavior, reservation table, and version markers remain untouched. This supports **no new Commerce migration** for the planned version bump; it does not assert that Strapi's own startup schema synchronization is a byte-for-byte no-op. Strapi remains sole owner of framework schema sync. The data-preservation requirements remain binding. Validation of upgrading an existing Commerce database from Strapi 5.67.0 is deferred and is not part of ABS F005 clean-state installation or functionality checks. Until separately authorized and evidenced, preservation across that upgrade and its migration/failure behavior remain unverified. If it is later authorized, record source state and prove preservation of records, IDs, values, relations, media and bytes, publication states, admin permissions/settings, Commerce reservation rows, and existing markers. Any unexpected framework migration or unsupported source state is a stop condition; do not retry blindly or introduce an unplanned migration.

## Validation ownership, transfer conditions, and order

The sequence and guarded evidence procedure are in [quickstart.md](./quickstart.md). The existing IMPLEMENT evidence is 170/170 isolated unit tests PASS and typecheck PASS, bound to verified implementation SHA `b58fa0be2885fde6f67083b9ee697028c32c46a4`. These checks are not repeated while their source and dependency inputs remain unchanged. After Architect static approval of that exact revision and confirmation that mandatory unit/source gates pass for it, the Owner may transfer the approved Commerce artifact to ABS F005 using the ABS/Feature 007 approved-SHA synchronization procedure. The transfer must identify the exact Commerce SHA and artifact, preserve ordinary peer resolution, and target the Owner-confirmed ABS F005 DEV environment; stop if provenance, environment identity, dependencies, or the approved SHA cannot be verified. In ABS F005 DEV, the Owner evaluates installation/startup and applicable Commerce functionality while developing ABS, reusing existing Feature 001–010 acceptance artifacts and avoiding duplicate equivalent checks. ABS VALIDATE use follows ABS's own development, review, and acceptance gates; package synchronization there is Owner-run through the approved-SHA procedure and uses the same F011 revision or an explicitly reviewed later revision. Capture the Commerce SHA, ABS SHA, dependency/environment identity, check outcomes, and references to reused evidence. Existing-Commerce-database upgrade and data-preservation checks remain deferred; no separate Commerce runtime stand is permitted. Do not claim full runtime or upgrade compatibility while required evidence remains pending. Do not rerun broad historical checks that do not exercise changed Strapi/package surfaces without a demonstrated reason.

## Downstream TASKS alignment gate

The current approved `tasks.md` still contains the prior standalone clean-install and 5.67.0 existing-database upgrade tasks. It was explicitly outside this corrective PLAN scope and is unchanged. Before entering any later TASKS/VALIDATE work, the approved task set must be reconciled with this plan and the current SPEC: ABS F005 placement, no separate Commerce runtime stand, no duplicated applicable evidence, deferred existing-database upgrade, and pending status for unrun checks. Until that separate task-stage review is complete, the stale task wording must not authorize those superseded scenarios.

## Project Structure

### Documentation (this feature)

```text
specs/011-strapi-5-68-compatibility/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    └── compatibility.md
```

### Source and validation layout

```text
admin/src/                         # plugin admin integrations
server/src/                        # plugin server and persistence behavior
tests/unit/                        # isolated unit tests
tests/integration/                 # prepared Owner-run acceptance checks
services/strapi-host/              # validation host manifest and lockfile
compose.dev.yaml                   # isolated DEV environment
compose.validate.yaml              # isolated VALIDATE environment
```

**Structure Decision**: Keep the existing single plugin plus validation host. No new package, migration framework, test environment, or infrastructure is required.

## Complexity Tracking

No Constitution violations or additional architecture complexity are proposed.
