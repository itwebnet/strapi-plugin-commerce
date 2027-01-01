# Implementation Plan: Strapi 5.68.0 Compatibility

**Branch**: `feature/011-strapi-5-68-compatibility` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

Update the plugin and its validation host from Strapi 5.67.0 to 5.68.0 through ordinary npm dependency resolution. The expected bounded dependency surface is the root plugin `@strapi/strapi` pin (development and peer dependency), the root `@strapi/design-system` pin (5.68 admin moves to 2.7.0), and the host `@strapi/strapi` pin, with their corresponding two lockfiles. Do not change Node/npm pins, unrelated dependency versions, build configuration, environment configuration, or application code unless a concrete incompatibility is reproduced and Architect/Owner approval authorizes that scope. No Commerce data migration is indicated by the release-diff review; Strapi remains the sole owner of its schema synchronization. Owner-run upgrade validation must still prove that 5.67.0 state survives the framework update.

## Technical Context

**Language/Version**: TypeScript; Node.js 22.23.4, npm 10.9.9 (project pins)

**Primary Dependencies**: Strapi `5.67.0` → `5.68.0`; Strapi Design System `2.6.0` → `2.7.0`; React 18.3.1; SDK Plugin 6.1.1

**Storage**: PostgreSQL; Strapi-managed content tables plus Commerce's Strapi-registered slug reservation model and Core Store migration markers

**Testing**: Existing isolated unit suite (121 tests at the Feature 007 baseline), typecheck/source checks, ordinary npm dependency resolution, then Owner-run clean-install and 5.67→5.68 runtime/data acceptance checks

**Target Platform**: Supported Strapi host, initially PostgreSQL per Constitution; isolated project DEV/VALIDATE Compose environments

**Project Type**: Strapi plugin with an isolated validation host

**Performance Goals**: No new performance target; preserve existing documented behavior

**Constraints**: No peer override/bypass; exact project toolchain; no application or dependency scope expansion without evidence and approval; no Codex runtime/DB/integration execution; preserve operational state and existing contracts

**Scale/Scope**: One Strapi minor-version step, 5.67.0 to 5.68.0, in Commerce only

### Toolchain decision

The requested Node pin `22.23.4` is present at `/home/red/.nvm/versions/node/v22.23.4/bin/node`; invoking that binary reports `v22.23.4`. Its bundled npm CLI reports `10.9.9`, matching `services/strapi-host/package.json` and the Feature 007 operations guide. The shell's active Node/npm are `24.19.0`/`12.2.0`; they were not activated or changed. PLAN can proceed, but every later toolchain-dependent command must explicitly activate and verify the project pin using the documented NVM workflow. No dependency installation was run in PLAN.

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

No Strapi 5.68.0 migration entry or change to Commerce schema/data migration code was found in the reviewed v5.67.0→v5.68.0 source comparison. No Commerce content type, field, relation, stored meaning, seed/reference state, or Commerce marker change is proposed. Feature 009/010 slug migration behavior, reservation table, and version markers remain untouched. This supports **no new Commerce migration** for the planned version bump; it does not assert that Strapi's own startup schema synchronization is a byte-for-byte no-op. Strapi remains sole owner of framework schema sync. During Owner-run upgrade validation, record source state and prove preservation of records, IDs, values, relations, media and bytes, publication states, admin permissions/settings, Commerce reservation rows, and existing markers. Any unexpected framework migration or unsupported source state is a stop condition; do not retry blindly or introduce an unplanned migration.

## Validation ownership and order

The sequence and guarded scenarios are in [quickstart.md](./quickstart.md). At minimum: ordinary npm resolution under pinned toolchain; required isolated unit and type/source checks for the exact implementation SHA; then Owner-run clean 5.68.0 install and existing 5.67.0 upgrade/data preservation on isolated environments; targeted admin relation authorization, public API contract, slug lifecycle, media and failure-path acceptance. Reuse unchanged Feature 001–010 contract artifacts and Feature 007 environment procedure; rerun the Feature 007 baseline unit suite because dependency changes invalidate revision-bound evidence. Do not rerun broad historical checks that do not exercise changed Strapi/package surfaces without a demonstrated reason.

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
