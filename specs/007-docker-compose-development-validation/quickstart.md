# Feature 007 Operations and Owner Validation Guide

**Status**: T001–T024 source work is complete and delivered for independent Architect review. T025 remains open for Owner after Architect review and successful exact-revision unit/source verification. The baseline unit fixture defect is corrected; all 121 isolated unit tests and typecheck pass. No Compose, Strapi, database, integration, E2E, or runtime check was run by Codex.

## Purpose and responsibilities

- **DEV**: local Commerce development. Compose Watch rebuilds the Commerce package and Strapi image before replacing Strapi; contributors inspect changes in the browser. Unit tests and typecheck are separate commands.
- **VALIDATE**: isolated Strapi host for an npm package built from one approved full source SHA. It updates only through one explicit command.
- **Codex**: prepare Compose/host/scripts/tests and execute only isolated unit tests plus individually inspected non-runtime source checks during IMPLEMENT. Codex does not run containers or dynamic acceptance checks.
- **Architect**: review the exact remote PLAN/IMPLEMENT revisions statically; provide the full implementation SHA authorized for later package validation; do not claim runtime proof from static review.
- **Owner**: provision local secrets, execute dynamic/container/browser/package/runtime and persistence checks after the gates, return exact output, and separately authorize any destructive cleanup or legacy state transfer.

## One-time safe prerequisites

1. Use the project toolchain: Node.js `22.23.4` from `.nvmrc` and npm `10.9.9` in the host image. Docker Compose `2.22.0` or later is required for native Compose Watch `action: rebuild` and the documented `up --wait` readiness operation.
2. Before starting either new project, perform only a read-only inventory of currently running Compose projects/containers and listening host ports. Do not stop or reconfigure any old manual Strapi/PostgreSQL host. If `13477` or `13478` is occupied, do not start; ask the Owner to resolve the port assignment.
3. Provision separate owner-only config files outside Git:

   - `$HOME/.local/share/itwebnet/secrets/strapi-plugin-commerce/dev/compose.env`
   - `$HOME/.local/share/itwebnet/secrets/strapi-plugin-commerce/validate/compose.env`

   Directories must be mode `0700`, files `0600`, and owned by the operating user. The files contain synthetic local DB/Strapi values only. Never print their content, put values in command arguments/logs/chat, or reuse credentials from another project/environment. The Compose files read different files. If provisioning rules require an existing Runbook, stop and follow it; this guide does not provision real or production secrets. Non-secret templates are maintained at `services/strapi-host/env/dev.compose.env.example` and `services/strapi-host/env/validate.compose.env.example`; keep real files outside Git at the listed paths.
4. Do not copy data or media from `.commerce-validation.*`, ABS, or PROD. New Compose projects start with new, empty volumes. Old hosts and their data/processes remain untouched.

Before startup, inspect only whether `127.0.0.1:13477` or `127.0.0.1:13478` is occupied and whether the proposed Compose project/volume identities already exist. This is a read-only Owner preflight. If there is a port or identity conflict, stop and ask the Owner for direction. Do not inspect secret values or stop/change old hosts, ABS, or PROD.

## IMPLEMENT source-only verification boundary

The following are permitted for Codex on the host after implementation: `npm run test:unit`, `npm run typecheck`, `git diff --check`, and individually inspected static/document checks. Expected source assertions include exact Node/npm/Strapi/React/PostgreSQL pins; separate external DEV/VALIDATE env paths; loopback-only ports; independent project/network/database/media names; no PostgreSQL host port; no destructive volume flags; and the exact-SHA-only VALIDATE update path. These checks must read source or run isolated unit tests only. Do not invoke Docker/Compose, containers, Strapi, PostgreSQL, package/runtime acceptance, browser checks, or aggregate scripts that could invoke those operations.

## T007 source gate result

The current native rebuild evidence and result are recorded in [`research.md`](./research.md#current-t007-gate-compose-watch-rebuild-sequencing-compose-2220). Compose v2.22.0 source confirms image preparation completes before container convergence/replacement, and a build error returns before that path. This proves the build failure boundary only; successful container start/readiness remains Owner validation. The earlier SDK/Yalc publication-signal finding remains in research as historical rationale for the Owner-approved architecture change.

Prerequisite evidence: under Node `v22.23.4` / npm `10.9.9`, host lockfile generation completed and `npm ci --no-audit --no-fund` completed (“added 1474 packages”). The root Commerce `package-lock.json` was not changed. npm reported deprecated transitive dependencies including `@koa/router@12.0.2`; this is recorded as install output, not treated as a feature requirement change. No Docker or service was invoked.

Prior checkpoint evidence: `git diff --check` passed; a static manifest/lock assertion confirmed the SDK/TypeScript root pins and Strapi/React/Yalc host pins aligned, and both environment templates contained only non-secret placeholders. Yalc is now removed from the host manifest/lock.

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

Codex executes permitted isolated unit/source checks on the host with the pinned Node/npm toolchain during IMPLEMENT, without containers. Owner may repeat these checks for exact-revision proof. Owner performs dynamic browser and Strapi checks only after the applicable static gate. The concrete file/service names are in the Compose files and the commands above.

## DEV Owner acceptance (T011)

After Architect static approval and exact-revision unit/source checks, Owner starts DEV with the command above and confirms `up --wait` reports readiness. In a separate foreground terminal, Owner runs the `watch` command above and keeps it active. Make a controlled tracked Commerce backend change and an admin change; observe a complete image build before Strapi replacement and verify each expected result in the browser. Confirm PostgreSQL remains healthy and a synthetic record plus media file survive the update. In a disposable local change, introduce a controlled build failure and confirm the existing Strapi container is not replaced; restore only that controlled edit. Capture Compose version, build/recreate ordering, relevant non-secret logs and browser result. Stop Watch with Ctrl-C before ordinary `stop`/`down`. This scenario is pending and must not be run by Codex.

## Update VALIDATE from an approved SHA (T016)

Use the full implementation SHA explicitly supplied by the Architect after static review and Owner approval. Never substitute the PLAN SHA, a moving branch name, or uncommitted local changes.

```bash
./scripts/commerce-validate-update.sh <full-approved-sha>
```

The first activation must use this command; ordinary Compose start fails closed until an installed package and matching non-secret provenance exist. The command keeps each tarball under the external VALIDATE artifacts directory and the complete installed package and built admin in a retained local VALIDATE image (no mutable dependency volume). One successful command must:

1. verify repository identity, authorized remote, full SHA and committed tree;
2. build and pack `strapi-plugin-commerce` from that commit with the pinned Node/npm lockfile, without using the contributor's current working tree;
3. report source SHA, package name/version and tarball SHA-256;
4. install that exact tarball into the separate VALIDATE Strapi host and perform the host/admin build needed to load it;
5. compare installed package metadata and server/admin entrypoints with the guarded tarball;
6. build the candidate image before recreating only the VALIDATE Strapi service (not its database/media volumes), wait for the Compose Strapi healthcheck, and require `GET /api/commerce/catalog/categories` to return HTTP 200;
7. return success only if each identity and readiness check passes.

Failure returns nonzero, records a non-secret failure summary, preserves DB/media data and never reports successful validation. It may leave Strapi unavailable until the failure is corrected/retried. It must not change DEV or stop old hosts.

Subsequent start uses the ordinary VALIDATE `up --detach --wait` command above. The retained image is reused without rebuilding or pulling. Its entrypoint checks the retained installed package metadata against the source SHA, package version and digest provenance before launching Strapi. No VALIDATE Watch rule exists.

## VALIDATE Owner acceptance (T017)

After the applicable Architect and exact-revision unit/source gates, Owner checks that ordinary first start is rejected before a package update, then runs the command with the Architect-approved full SHA. Confirm the printed SHA/name/version/tarball digest against the external artifact and provenance record, successful metadata plus all four packed server/admin entrypoint byte comparisons, Strapi health, and the Commerce categories route HTTP 200. Try an invalid/nonexistent SHA in a controlled attempt and confirm failure without a successful provenance update. Stop/down/up VALIDATE and confirm the same installed package SHA/version starts from retained state. Change DEV source and confirm VALIDATE's provenance is unchanged until another explicit update. If a simulated post-install failure is needed, use disposable state; preserve the real DB and uploads volumes. Return actual unedited output to Architect. Codex does not run these checks.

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

## Owner isolation and retention procedure (T019, T021)

With both environments running, record `docker compose ... ps` output and confirm DEV is reachable only at `127.0.0.1:13477`, VALIDATE only at `127.0.0.1:13478`, and neither PostgreSQL service publishes a host port. Compare project names, generated networks, environment files, and all four DB/uploads volume identities. Create distinct synthetic records and media in each environment; record stable document IDs and each file's SHA-256. Perform a VALIDATE package update, then separately stop/start and down/up each project, and confirm the same record IDs and exact media hashes in the originating environment. Inspect source commands for volume removal/prune flags; do not execute cleanup. For a missing secret file or occupied port, verify startup fails and stop before changing the configuration or any old host. Confirm no mount references a legacy test host, ABS or PROD path. Return actual outputs to Architect; Codex does not start or inspect existing hosts.

## IMPLEMENT source-check results and unit fixture correction (T023–T024)

- Toolchain: Node.js `v22.23.4`, npm `10.9.9` (NVM loaded from `/home/red/.nvm/nvm.sh` because interactive `nvm` was not on the command PATH).
- Root cause: the boundary test cast its Strapi fixture to `any` while omitting the required `dirs.app.root` used by `validateGraphAfter`. Its publication callback also did not model the Document Service state transition and its `findMany` returned no published categories, so the intended post-publication graph validation failed first and the missing fixture directory masked that validation error with a TypeError.
- Baseline evidence: the named test failed with the same TypeError and stack on a temporary `git archive` of approved starting SHA `e217090cb848d3755d4be518e95111596d2056cc`. The temporary tree was removed automatically. The defect therefore predates Feature 007.
- Correction: only `tests/unit/catalog-integrity.test.ts` changed for the test fix. The fixture now supplies `dirs.app.root`, tracks published category IDs, reflects them in `findOne`/`findMany`, and models publication inside `next()`. Assertions were retained. No product source or behavior changed.
- Targeted unit test: passed (1 test, 0 failures).
- `npm run test:unit`: passed (121 tests, 0 failures; Node.js `v22.23.4`, npm `10.9.9`).
- `npm run typecheck`: passed (Node.js `v22.23.4`, npm `10.9.9`).
- `git diff --check`: passed after the fixture and documentation edits.
- Static checks: both Compose files parsed as YAML; assertions confirmed project service sets, loopback ports, no PostgreSQL host ports, DEV-only rebuild watch, version pins, and distinct volume counts. `bash -n scripts/commerce-validate-update.sh`, `node --check services/strapi-host/validate-entrypoint.js`, and `git diff --check` passed. Host manifest/lock assertions confirmed Yalc is absent and pinned versions remain aligned; environment templates contain placeholders only.
- Documentation checks: local Markdown links resolved and `requirements.md` remains 26/26 checked. No secrets, Docker/Compose commands, containers, Strapi, PostgreSQL, browser, or dynamic checks were run by Codex. T025 remains unexecuted for Owner after Architect review and exact-revision checks.

## VALIDATE host admin dependency correction

The Owner-reported VALIDATE admin build failure was caused by the Strapi host manifest not declaring two direct dependencies required by Strapi 5.67.0's admin peer contract. The existing host lockfile already resolved `react-router-dom` to `6.30.6` and `styled-components` to `6.7.0`; Strapi and `@strapi/admin` peer ranges are `^6.30.3` and `^6.0.0`, respectively. Added those exact existing versions to the host manifest and lockfile, without changing the root lockfile. Lockfile change is limited to root dependency declarations and npm's peer metadata flags; no package version or tarball resolution changed.

Verification on Node.js `v22.23.4` / npm `10.9.9`: isolated `npm run test:unit` passed (121/121); `npm run typecheck` passed; static manifest/lock/peer-range check confirmed both exact pins and Strapi 5.67.0 compatibility; `git diff --check` passed. No Docker, Compose, Strapi, or runtime check was run. `npm audit fix` was not run. T025 remains open.

## Architect correction

DEV now has a Strapi HTTP healthcheck. VALIDATE builds the complete candidate image from the approved committed tree and exact tarball before service replacement; admin output and installed dependencies remain in the image across down/up. No shared mutable dependency volume is used. Static correction only; repeat host unit/typecheck and source checks before Owner dynamic validation.

## DEV startup configuration correction

Owner observed image build success and healthy PostgreSQL at source `62fcc2265386fae0345eeb6bed665dab7c57ce6b`, but Strapi exited 0 before readiness. Logs explicitly rejected database.ts and server.ts in the JavaScript host, leaving db.config.connection undefined. Converted both host configurations to CommonJS .js with identical settings; removed unsupported .ts files. No data or runtime changes performed by Architect. Repeat unit/source checks and Owner DEV startup; T025 remains open.

## DEV plugin discovery and admin configuration correction

Owner observed healthy DEV Strapi and PostgreSQL at `13012334326a9583adbc0dcbea612f4cacd2a0dd` (image `sha256:b75891de53184ccf85059097842593b29f85ec5ae937b16d5f154d94391a31a2`), but Commerce tree returned HTTP 404 and npm listed the package as extraneous. Both image targets now save the exact local tarball dependency in the image-local host manifest for normal Strapi plugin discovery; committed host lockfile is unchanged. The routes:list command also failed with missing auth.secret; admin.js now binds the existing external admin secrets, including encryption and transfer salt. No runtime checks performed by Architect; repeat unit/source proof and DEV startup. T025 and dependency security assessment remain open.

## Owner reduced acceptance checkpoint — 2026-12-22

Owner approved stopping the current validation campaign and deferring remaining checks to actual subsequent development. This is limited acceptance of observed DEV readiness, not full VALIDATE completion or release approval. T025 remains unchecked under the existing task gate.

Evidence at source `c32661491fca1e450b12f991e02aee0c5f626fc0`: Owner unit suite and typecheck/source correction checks passed; Node 22.23.4, npm 10.9.9, Compose 5.7.1 on Kali. Preflight found both ports free and no prior Commerce Compose projects/volumes. Separate external configs created. DEV image built, PostgreSQL and Strapi healthy, health HTTP 204, category tree HTTP 200 with empty data, admin browser showed five Commerce models. Admin secret warnings absent in returned startup log. Compose Watch enabled and cached initial build observed (reported image `sha256:b6f4ccbdbf1e1edd428da0497bad84f5127897a41bebac15dd7173a901d24d4f`; running container image identity not independently confirmed).

Open/not run: actual source-triggered backend/admin rebuild and failed-build protection; DB/media persistence across rebuild and lifecycle; all VALIDATE activation, artifact identity, failure and retained-image scenarios; simultaneous isolation and missing-config/port-conflict scenarios; full legacy non-interference verification. Known open defect: npm ls reports installed local tarball dependency invalid (ELSPROBLEMS), despite working Commerce API. Dependency security assessment remains open (earlier install reported 6 high, 22 moderate, 1 low). No release, PROD, merge or destructive operation authorized by this checkpoint. Preserve DEV data and complete outstanding gates before claiming full acceptance.
