# Feature 007 Operations and Owner Validation Guide

**Status**: IMPLEMENT checkpoint T007 resolved by Owner-approved architecture correction; implementation remains pending. T001–T006 prerequisite work is complete. No Compose, Strapi, database, integration, E2E, or runtime check was run by Codex. The Owner dynamic validation matrix below remains open.

## Purpose and responsibilities

- **DEV**: local, source-linked Commerce development. SDK rebuild/link and Strapi update happen automatically; contributors inspect changes in the browser. Unit tests and typecheck are separate commands.
- **VALIDATE**: isolated Strapi host for an npm package built from one approved full source SHA. It updates only through one explicit command.
- **Codex**: prepare Compose/host/scripts/tests and execute only isolated unit tests plus individually inspected non-runtime source checks during IMPLEMENT. Codex does not run containers or dynamic acceptance checks.
- **Architect**: review the exact remote PLAN/IMPLEMENT revisions statically; provide the full implementation SHA authorized for later package validation; do not claim runtime proof from static review.
- **Owner**: provision local secrets, execute dynamic/container/browser/package/runtime and persistence checks after the gates, return exact output, and separately authorize any destructive cleanup or legacy state transfer.

## One-time safe prerequisites

1. Use the project toolchain: Node.js `22.23.4` from `.nvmrc` and npm `10.9.9` in the host image. Use Docker Compose 2.22 or later for the documented `up --wait` readiness operation.
2. Before starting either new project, perform only a read-only inventory of currently running Compose projects/containers and listening host ports. Do not stop or reconfigure any old manual Strapi/PostgreSQL host. If `13477` or `13478` is occupied, do not start; ask the Owner to resolve the port assignment.
3. Provision separate owner-only config files outside Git:

   - `$HOME/.local/share/itwebnet/secrets/strapi-plugin-commerce/dev/compose.env`
   - `$HOME/.local/share/itwebnet/secrets/strapi-plugin-commerce/validate/compose.env`

   Directories must be mode `0700`, files `0600`, and owned by the operating user. The files contain synthetic local DB/Strapi values only. Never print their content, put values in command arguments/logs/chat, or reuse credentials from another project/environment. The Compose files read different files. If provisioning rules require an existing Runbook, stop and follow it; this guide does not provision real or production secrets. Non-secret templates are maintained at `services/strapi-host/env/dev.compose.env.example` and `services/strapi-host/env/validate.compose.env.example`; keep real files outside Git at the listed paths.
4. Do not copy data or media from `.commerce-validation.*`, ABS, or PROD. New Compose projects start with new, empty volumes. Old hosts and their data/processes remain untouched.

Before startup, inspect only whether `127.0.0.1:13477` or `127.0.0.1:13478` is occupied and whether the proposed Compose project/volume identities already exist. This is a read-only Owner preflight. If there is a port or identity conflict, stop and ask the Owner for direction. Do not inspect secret values or stop/change old hosts, ABS, or PROD.

## IMPLEMENT source-only verification boundary

The following are permitted for Codex on the host after implementation: `npm run test:unit`, `npm run typecheck`, `git diff --check`, and individually inspected static/document checks. Expected source assertions include exact Node/npm/Strapi/React/PostgreSQL pins; separate external DEV/VALIDATE env paths; loopback-only ports; independent project/network/database/media names; no PostgreSQL host port; no destructive volume flags; and the exact-SHA-only VALIDATE update path. These checks must read source or run isolated unit tests only. Do not invoke Docker/Compose, containers, Strapi, PostgreSQL, package/runtime acceptance, browser checks, or aggregate scripts that could invoke those operations.

## T007 IMPLEMENT gate and current checkpoint

The exact-source review is recorded in [`research.md`](./research.md#t007-gate-exact-sdk-and-yalc-completion-signal). SDK `watch:link` exposes only a nodemon `restart` event before `yalc push --changed` runs. Yalc 1.0.0-pre.53 can exit 0 when `--changed` skips publishing identical content, so CLI success alone does not confirm that a package was published. No DEV supervisor or Compose definition was implemented. Implementation stopped here; T008 onward were not started. Owner subsequently approved Compose Watch rebuild instead of Yalc/supervisor; see research decision. Resume only after corrected plan/tasks review.

Prerequisite evidence: under Node `v22.23.4` / npm `10.9.9`, host lockfile generation completed and `npm ci --no-audit --no-fund` completed (“added 1474 packages”). The root Commerce `package-lock.json` was not changed. npm reported deprecated transitive dependencies including `@koa/router@12.0.2`; this is recorded as install output, not treated as a feature requirement change. No Docker or service was invoked.

Checkpoint checks: `git diff --check` passed; a static manifest/lock assertion confirmed the SDK/TypeScript root pins and Strapi/React/Yalc host pins align, and both environment templates contain only non-secret placeholders. `npm run test:unit` and `npm run typecheck` were not run because T007 requires stopping IMPLEMENT for Architect Review before later tasks. No Docker, Compose, Strapi, PostgreSQL, integration, E2E, browser, or runtime check was run.

## Start both environments

DEV and VALIDATE may run at the same time. They have separate Compose project names, networks, configuration, Postgres volumes, media volumes and loopback ports.

```bash
docker compose --project-name commerce-dev --file compose.dev.yaml up --build --detach --wait
```

For first VALIDATE activation, run the approved-SHA update command in the section below. Only after successful installation may ordinary VALIDATE start use `docker compose --project-name commerce-validate --file compose.validate.yaml up --detach --wait`. Missing or invalid retained artifacts must block start, including after down/up.

Open the DEV Strapi admin at `http://127.0.0.1:13477/admin` and VALIDATE at `http://127.0.0.1:13478/admin`. PostgreSQL has no published host port. Stop before proceeding if either Compose command reports an unhealthy service, missing config, or port conflict.

## Ordinary operations

```bash
# DEV
docker compose --project-name commerce-dev --file compose.dev.yaml ps
docker compose --project-name commerce-dev --file compose.dev.yaml logs --follow --tail=100 strapi
docker compose --project-name commerce-dev --file compose.dev.yaml stop
docker compose --project-name commerce-dev --file compose.dev.yaml down

# VALIDATE
docker compose --project-name commerce-validate --file compose.validate.yaml ps
docker compose --project-name commerce-validate --file compose.validate.yaml logs --follow --tail=100 strapi
docker compose --project-name commerce-validate --file compose.validate.yaml stop
docker compose --project-name commerce-validate --file compose.validate.yaml down
```

`stop`, `down`, and ordinary start/update leave named DB and uploads volumes intact. Do not add `-v`, run volume-prune commands, or delete host data directories. There is no cleanup command in this feature; destructive cleanup requires separate explicit Owner permission and a separately guarded operation.

## DEV source update and separate source checks

After DEV starts, run `docker compose --project-name commerce-dev --file compose.dev.yaml watch` in a foreground terminal and keep it running. Native rebuild builds and installs Commerce and builds Strapi admin in the image before replacing Strapi. PostgreSQL stays running. Failed builds must not replace the running service. Inspect the browser result; stop watch with Ctrl-C before stop/down.

Unit tests and typecheck do not run as part of the automatic watcher:

```bash
npm run test:unit
npm run typecheck
```

Codex executes permitted isolated unit/source checks on the host with the pinned Node/npm toolchain during IMPLEMENT, without containers. Owner may repeat these checks for exact-revision proof. Owner performs dynamic browser and Strapi checks only after the applicable static gate. The paths/service names are proposed and must be reconciled with the final implementation before this guide is accepted.

## Update VALIDATE from an approved SHA

Use the full implementation SHA explicitly supplied by the Architect after static review and Owner approval. Never substitute the PLAN SHA, a moving branch name, or uncommitted local changes.

```bash
./scripts/commerce-validate-update.sh <full-approved-sha>
```

One successful command must:

1. verify repository identity, authorized remote, full SHA and committed tree;
2. build and pack `strapi-plugin-commerce` from that commit with the pinned Node/npm lockfile, without using the contributor's current working tree;
3. report source SHA, package name/version and tarball SHA-256;
4. install that exact tarball into the separate VALIDATE Strapi host and perform the host/admin build needed to load it;
5. compare installed package metadata and server/admin entrypoints with the guarded tarball;
6. recreate/restart only the VALIDATE Strapi service (not its database/media volumes), wait for readiness, and check that the Commerce route is registered;
7. return success only if each identity and readiness check passes.

Failure returns nonzero, records a non-secret failure summary, preserves DB/media data and never reports successful validation. It may leave Strapi unavailable until the failure is corrected/retried. It must not change DEV or stop old hosts.

## Owner-run dynamic acceptance scenarios

Run only against the exact approved implementation SHA after Architect static approval and passing exact-revision unit/source checks. Record Compose/Engine/image versions, OS, full source SHA and environment identities with results. Use synthetic data only.

1. **DEV automatic update**: start DEV and verify Strapi/PostgreSQL readiness; make one harmless tracked Commerce source change in a controlled local development worktree; observe successful Compose image rebuild and Strapi recreation; inspect the expected result in the browser without manual package reinstall. Also verify a controlled failed image build does not replace the running Strapi service or report the edit as applied. Confirm PostgreSQL stays available and the page/API reflects the new plugin code. Restore the temporary source change explicitly and confirm the worktree is clean; do not reset or discard unrelated changes.
2. **VALIDATE exact artifact/runtime identity**: verify first ordinary start without an installed artifact fails, then run the single update command with the approved full SHA. Compare reported tarball SHA and package identity with the retained artifact/provenance record; inspect the installed package comparison; require Strapi health and the Commerce route to succeed. Confirm source changes in DEV do not change VALIDATE's recorded SHA, artifact digest or runtime until the explicit update command runs again.
3. **Simultaneous isolation**: keep both projects running. Confirm endpoints are exactly the two loopback addresses, DB has no host-published port, project networks and volume identities differ, and each configuration points only to its own DB. Create different synthetic markers in each environment; confirm neither environment sees the other's record/upload.
4. **Persistence**: in each environment create a synthetic record and upload a small synthetic media file; record the stable record/document ID and file SHA-256. Perform ordinary package update (VALIDATE), Compose stop/start, and Compose down/up in separate steps. Confirm the same record ID and media bytes/checksum remain in their original environment after every step.
5. **Failure handling**: submit an invalid/nonexistent SHA in a controlled update attempt and confirm it fails before replacing the installed artifact. Use a disposable update failure only if needed to exercise a post-build error; do not damage or clear the retained DB/media state. Verify missing config/port conflict is a failed/incomplete startup, not success.
6. **Cleanup guard**: inspect documentation/commands and confirm no normal operation deletes named volumes. Do not execute destructive cleanup as part of acceptance.
7. **Legacy host transition**: verify no old host/process/volume/data path was adopted or altered. If a port conflict appears, stop and return it to Owner; do not stop the old host.

Owner returns actual command output and environment/source identities to Architect. Codex does not execute these dynamic checks.
