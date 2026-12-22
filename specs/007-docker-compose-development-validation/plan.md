# Implementation Plan: Docker Compose Development and Validation

**Branch**: `feature/007-docker-compose-development-validation` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Approved planning baseline**: `ae8c10c0acd68fe95aa209fbd891c40b85cdd17c`
**Constitution**: Commerce Constitution 1.0.0, ratified 2026-12-20.

## Summary

Provide two independent, loopback-only Strapi/PostgreSQL Compose projects. DEV uses the pinned Plugin SDK `watch:link` flow and a Strapi development host that restarts only after successful linked-package publication; VALIDATE installs a packed Commerce package built from an explicitly approved SHA, checks the installed package against the artifact, rebuilds/restarts Strapi, and waits for readiness. Use separate Compose projects, default networks, env files, and persistent database/media volumes. Use one small SHA-guarded update script only for the package build/install/provenance/readiness sequence that Compose cannot perform by itself. Update Commerce `README.md` and `AGENTS.md` without duplicating their detailed instructions.

The recommended approach and tradeoffs are documented in [research.md](./research.md). This is a PLAN proposal, pending independent Architect review and Owner approval; it does not authorize implementation or runtime validation.

## Technical Context

**Language/Version**: Node.js 22.23.4 (repository `.nvmrc`; package engine `>=22 <23`); TypeScript 5.9.3
**Primary Dependencies**: Strapi 5.67.0; `@strapi/sdk-plugin` 6.1.1; React/React DOM 18.3.1; Docker Compose 2.20 or later for the documented `up --wait` readiness operation (5.7.1 observed locally)
**Storage**: PostgreSQL 17 (plan to pin `postgres:17.12-alpine3.24`); separate named PostgreSQL and uploads volumes for DEV and VALIDATE
**Testing**: `npm run test:unit` and `npm run typecheck` remain separate. Codex may run isolated unit tests and individually inspected non-runtime source checks during IMPLEMENT on the host without containers. Owner runs browser, container, Strapi, HTTP, persistence, isolation, and other dynamic checks after Architect static approval and passing exact-revision unit/source checks.
**Target Platform**: Local Linux Docker Engine with Docker Compose; host-published Strapi ports bind only to `127.0.0.1`
**Project Type**: Strapi 5 plugin plus local Strapi development/validation hosts and Compose documentation/configuration
**Performance Goals**: Source changes trigger SDK incremental plugin builds; no full Strapi image rebuild per source edit. VALIDATE package update is one explicit operation and waits for readiness.
**Constraints**: Do not use DEV source as VALIDATE's installed artifact. Preserve the existing package lock and package identity. Keep secrets outside Git. Keep normal stop/update data-safe. Do not modify ABS, PROD, old test hosts, or existing data/processes. Do not add a custom orchestrator where Compose and maintained SDK tools suffice.
**Scale/Scope**: One local contributor, two simultaneously runnable environments, synthetic data only. No deployment, multi-user access, backup/restore product, or production topology.

## Constitution Check

| Principle/gate | PLAN assessment |
|---|---|
| Universal Commerce | Pass: both hosts validate the standalone plugin and have no ABS/store-specific dependency. |
| Native Strapi Architecture | Pass: use the supported Strapi Plugin SDK and Strapi 5 host; keep PostgreSQL 17 as the initial database target. |
| Headless First | Pass: DEV permits browser inspection of the native Strapi admin; no storefront is introduced. |
| Commercial Integrity | Pass: only synthetic data is used; normal updates retain each environment's database and media. |
| Security and Open Source | Pass: no secrets in Git or command arguments; bind host ports to loopback; do not copy private/production data. |
| Simplicity and Compatibility | Pass with bounded tooling: Compose owns service/network/volume lifecycle; SDK owns plugin compilation/publication; one script coordinates the approved-SHA VALIDATE package sequence because Compose does not build an npm package from a selected Git revision. No general orchestrator. |
| SDD and validation gates | Pass: this PLAN prepares artifacts and commands only. No service, build, unit, integration, or runtime check is executed. Codex/Owner boundaries remain explicit. |
| Existing-state safety | Pass: plan makes no use of or changes to ABS, PROD, and existing temporary Strapi/DB hosts; transition is additive and guarded. |

## Proposed Architecture

### DEV

1. Add a maintained development Strapi host definition with the pinned Strapi/React versions and a deterministic host lockfile. Mount the Commerce working tree into its Node 22.23.4 container; keep `node_modules` in container-owned volumes rather than syncing host-native dependency trees.
2. Link `strapi-plugin-commerce` using the Plugin SDK's supported Yalc flow. Run `npm run watch:link` so the existing SDK compiles `server/` and `admin/` outputs and publishes the completed package to the linked host.
3. Keep the Strapi `develop` process under a maintained process supervisor in the same DEV service. Restart Strapi only on confirmed successful SDK/Yalc publication of the completed package; debounce may coalesce successful events but must not substitute for publication success. Failed builds or pushes must not trigger restart or report the edit as applied. Do not restart PostgreSQL. This is necessary because Strapi's plugin-development guide says server changes require a Strapi restart. Select a maintained supervisor and a success-event mechanism supported by the pinned SDK/Yalc implementation; inspect the actual completion boundary before implementation. If no reliable boundary exists, stop for Architect review rather than relying on a timer.
4. `docker compose up -d --wait` starts the DEV Strapi and PostgreSQL services. Compose owns start/stop/log/status. Source edits do not require a command or package reinstall. `test:unit` and `typecheck` remain separate explicit commands.

### VALIDATE

1. Keep a separate Strapi host project and Compose project with its own PostgreSQL/uploads volumes, environment file, and loopback port.
2. One `scripts/commerce-validate-update.sh <full-approved-sha>` operation validates the SHA against the authorized Commerce repository, exports that commit to a task-owned temporary directory outside the worktree, requires the caller's active Node.js to match the repository `.nvmrc` (22.23.4), installs from that commit's lockfile, builds the plugin, packs it, and computes the package SHA-256. It fails before package work if the toolchain does not match. It never uses the current dirty/uncommitted working tree as package input.
3. The same operation installs the tarball into VALIDATE, performs the Strapi host/admin build needed for the package, restarts the Strapi service without recreating or removing its data volumes, and waits for service/plugin readiness. If any stage fails, it reports failure and does not report validation success. The only temporary data removed automatically is the script's own temporary checkout; the artifact/provenance record is retained outside Git.
4. Record the approved source SHA, package name/version, tarball SHA-256, installed-package comparison result, Strapi version, and readiness result in a non-secret provenance record. Verify installed package metadata and packed entrypoint bytes against that exact tarball before readiness is accepted. Confirm the Commerce route is registered in the Owner-run dynamic scenario; `/_health` alone proves only Strapi process readiness.
5. First VALIDATE activation requires the explicit approved-SHA update command. Subsequent ordinary starts must reuse the last successfully installed artifact and fail if it is absent or invalid; never start an empty host or rebuild from DEV. Retain the installed artifact across down/up.
6. No DEV watcher or Compose Watch rule targets VALIDATE. Package changes happen only through this explicit command.

### Compose and persistence

- Use two ordinary Compose files and distinct project names: `commerce-dev` and `commerce-validate`. This gives them independent generated bridge networks and isolates their service DNS and mounts. Do not use `network_mode: host` or external shared networks.
- Publish only Strapi ports on loopback. Proposed ports are DEV `127.0.0.1:13477` and VALIDATE `127.0.0.1:13478`; PostgreSQL has no published host port. Keep these ports distinct from the ABS Compose development port and the conventional Strapi port.
- Each project has uniquely named persistent volumes for PostgreSQL and `public/uploads`. `stop`, `down`, and ordinary image/package updates preserve volumes. Do not document or expose `down -v`, volume pruning, or any cleanup target. Any future destructive cleanup requires separate Owner permission and a guarded command.
- Keep DEV and VALIDATE Compose interpolation files separate and outside Git under the established local secret root. Provision owner-only environment directories/files and never print, commit, or pass secret values in argv. Only synthetic credentials/data are allowed.

## Alternatives Considered

| Approach | Benefits | Costs / reason not selected |
|---|---|---|
| SDK `watch:link` + Yalc + explicit Strapi restart-on-published-package in the DEV host | Uses the already pinned SDK command; incremental package build; preserves package-shaped development; works with the existing npm package identity. | Requires Yalc and a small maintained process-supervision command so Strapi restarts after publication. Recommended; narrower than adding custom file-copy/build orchestration. |
| Compose Watch `sync`/`sync+restart` against source or `rebuild` the Strapi service on each edit | Native Compose file synchronization and lifecycle; supported by installed Compose. | Compose Watch does not compile the Plugin SDK package or publish a Yalc link. Restarting on source events can race compilation; rebuilding Strapi on every edit adds a full build and slows the primary loop. Keep it out of the selected source-change path. |
| `npm link` or an absolute local plugin resolve path | Fewer package-copy operations. | Strapi SDK docs recommend `watch:link`/Yalc for an external package; local plugin resolve has different entrypoint/core-dependency constraints and would test a different install path. It does not satisfy VALIDATE's packed-artifact requirement. |
| Manual `npm pack` and `npm install` in a temporary Strapi host | Reuses the existing acceptance pattern and avoids Compose. | Retains manual Strapi/database management and doesn't meet the requested single update command. Use the same artifact-verification idea inside the one guarded VALIDATE command instead. |
| Custom general-purpose environment orchestrator | Could unify arbitrary workflows. | Adds a second lifecycle abstraction over Compose with no distinct required guarantee. Rejected; the one script is limited to the exact-SHA package update transaction that Compose cannot perform. |

## Safe transition from the old test host

- Evidence inspected at PLAN is documentary/filesystem evidence only. Temporary validation workspaces exist outside the Commerce repository; one contains a Strapi host `.env` and PostgreSQL data-directory/lock artifacts. Their current process state was not checked, and secret values were not read. No claim is made that any legacy process is active or stopped.
- Do not adopt, move, mount, reinitialize, or delete any old host directory, database, upload directory, Docker volume, process, or artifact. Start new projects with fresh, uniquely named Compose volumes and the new port assignments.
- Before any future start, Owner validation performs a read-only host-port/container inventory without printing secret values. If either proposed port or project/volume name conflicts, stop before startup and resolve the conflict with the Owner; never stop or repurpose the old host automatically.
- Keep legacy hosts/data untouched after the Compose workflow is accepted. Any data transfer or retirement is a separate Owner-approved task with explicit source/target identifiers and backup/verification; this plan does not migrate legacy state.

## Validation Responsibilities

| Check | Prepared by | Executed by | Stage / boundary |
|---|---|---|---|
| Focused isolated unit tests (host Node, no containers) | Codex | Codex | IMPLEMENT only, after PLAN approval |
| TypeScript typecheck and individually inspected source/document checks | Codex | Codex | IMPLEMENT only; do not use aggregate commands that run dynamic checks |
| Compose configuration syntax and image/lockfile identity source checks | Codex | Codex | Static source checks only; `docker compose config` may be prepared, but do not launch services during PLAN |
| DEV source edit → package rebuild/link → Strapi update → browser result, including backend and admin changes | Codex documents guarded scenario | Owner | VALIDATE after Architect static approval and exact-revision unit/source verification |
| Both projects up simultaneously; loopback ports; distinct network/config/database/uploads; cross-environment isolation | Codex documents guarded scenario | Owner | VALIDATE |
| Exact approved SHA → package build/tarball SHA → installed package entrypoint equality → Strapi runtime/plugin readiness | Codex prepares guard and expected outputs | Owner | VALIDATE; no package command run by Codex |
| Synthetic record and media checksum retention across ordinary update/stop/start in each environment | Codex documents scenario | Owner | VALIDATE |
| Missing SHA, invalid package, failed build/install/readiness, and explicit cleanup guard | Codex documents failure scenarios | Owner | VALIDATE; cleanup itself is not executed |
| Independent static review of exact remote PLAN SHA | Architect | Architect | PLAN gate |

No build, unit test, typecheck, Compose config execution, container operation, browser, or runtime acceptance check was run during PLAN. `docker compose version` was read-only and returned v5.7.1.

## Project Structure

### Documentation (this feature)

```text
specs/007-docker-compose-development-validation/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/operations.md
└── checklists/requirements.md
```

### Proposed implementation/documentation layout

```text
compose.dev.yaml                 # DEV services, local ports and persistent volumes
compose.validate.yaml            # independent VALIDATE services and volumes
scripts/commerce-validate-update.sh # approved-SHA package/update/readiness sequence only
services/strapi-host/            # pinned host package/configuration shared as source, not mutable state
README.md                        # user-facing purpose and link to operations guide
AGENTS.md                        # Codex/Owner permissions, safety boundaries, canonical guide link
specs/007-.../quickstart.md      # guarded validation procedures and dynamic checks
```

The exact shared-host layout is a proposed implementation structure, not an existing path. Implementation must preserve distinct per-environment app dependency state and configuration even if host package metadata is shared.

**Structure Decision**: Keep Compose files at repository root for short, copyable CLI invocations; keep the only custom script at `scripts/`; keep Strapi host dependency/configuration files under `services/strapi-host/`; keep operator validation flows in the feature quickstart. README links to quickstart; AGENTS.md defines responsibility and safety rules and links to README/quickstart instead of duplicating commands.

## Complexity Tracking

No Constitution violation identified. The small VALIDATE SHA/update script is justified because it must connect an immutable Git revision to an npm tarball, installed host package, and readiness result; Compose has no native command that performs and verifies that package lifecycle. SDK Yalc linking and a maintained process supervisor are bounded to DEV. No generic orchestrator, shared database, data migration, custom product API, or ABS adaptation is proposed.

## Open checklist items resolved by this plan

- **CHK006**: User operations are a bounded set: DEV up/stop/status/logs and separate unit/typecheck; VALIDATE up/stop/status/logs plus one package-update command. Readiness is included in start/update.
- **CHK009**: Two project names, two files, unique loopback ports, default per-project networks, separate environment files, and unique named database/uploads volumes provide explicit boundaries.
- **CHK016**: Owner records a synthetic record identifier and uploaded-file SHA-256 in each environment before update/stop/start and compares exact identity/content afterward.
- **CHK021**: Both projects run concurrently with disjoint ports, networks, config and volumes; Owner verifies concurrent operation and unchanged per-environment markers.
- **CHK022**: Pin Node 22.23.4, SDK 6.1.1, TypeScript 5.9.3, Strapi 5.67.0, React/React DOM 18.3.1 and PostgreSQL 17.12; keep npm lockfiles authoritative and verify installed/container version output in Owner VALIDATE.
- **CHK023**: Commerce Constitution requires synthetic test/example data and prohibits private project materials. Owner scenarios use synthetic catalog records/uploads only; do not seed or copy data from old hosts, ABS, or PROD.
