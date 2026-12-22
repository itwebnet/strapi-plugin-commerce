# Feature 007 Research: Docker Compose Development and Validation

**Status**: PLAN proposal for Architect review; no implementation or runtime validation performed.
**Reviewed baseline**: `ae8c10c0acd68fe95aa209fbd891c40b85cdd17c`.
**Commerce Constitution**: 1.0.0.
**ABS read-only revision**: `5335c3b0fb579f8868aeb6df1fd6030745d6ce47`.

## Current Commerce state

- Root `package.json` already defines `build` (`strapi-plugin build`), `watch` (`strapi-plugin watch`), `watch:link` (`strapi-plugin watch:link`), `verify`, `typecheck`, and isolated `test:unit`. `@strapi/sdk-plugin` is exactly 6.1.1; plugin Strapi dev dependency is 5.67.0; TypeScript is 5.9.3; React is 18.3.1. `.nvmrc` is 22.23.4 and `engines.node` is `>=22 <23`.
- Plugin package identity is `strapi-plugin-commerce`, version `0.1.0`, Strapi plugin id `commerce`. Package exports point Strapi at the built `dist` files. The published package file list includes `dist`, README, and LICENSE, so validation must use a packed build, not only a checkout mount.
- The clean-host acceptance guide and `tests/integration/helpers/owner-host.ts` already require an exact source SHA, tarball SHA-256, package identity, and comparison of installed package entries against the guarded tarball. Reuse this evidence pattern in the new VALIDATE workflow; do not make those existing helpers run automatically during this PLAN.
- Commerce README identifies the pinned framework/toolchain and pending Owner runtime compatibility. The existing Feature 001 quickstart already separates Codex isolated unit/source checks from Owner install, database, HTTP, Admin UI, and runtime checks and provides a guarded source/package procedure. Feature 007 must link to and extend this model, not supersede it.
- There is no maintained Commerce Strapi host under the repository and no Commerce environment Runbook. Current clean-host instructions use Owner-provisioned disposable local hosts. The temporary `.commerce-validation.*` directories inspected read-only contain manually managed host/data artifacts. One contains a host `.env` and PostgreSQL directory/lock artifacts; their current process state was not checked, and no secret values were read.

## Plugin SDK and reload behavior

- The pinned SDK 6.1.1 advertises `watch` as plugin watch/compile and `watch:link` as compile plus `yalc push --publish`. The installed SDK implementation runs `npm run watch`, watches `./dist` with nodemon, and executes `yalc push --changed`. It prints Strapi-side Yalc link setup instructions. Yalc is a prerequisite; it is not in the current Commerce package dependencies.
- Official Strapi plugin docs recommend `watch:link` and Yalc for linking an external plugin package into a Strapi host. They state that server-side plugin changes require restarting Strapi. Therefore `watch:link` by itself does not prove that new server code is active in the long-running host.
- Original plan choice (superseded by Owner decision below): use SDK `watch:link` for package compilation/link updates and a small maintained process-supervision command in the DEV Strapi service to restart only Strapi only after confirmed successful linked-package publication. Keep PostgreSQL running. This avoids manual reinstall and whole-host image rebuilds. The exact successful-publication signal must be established by source inspection before implementation; debounce alone is insufficient. Failed compilation/publication must not trigger a restart. Owner verifies the behavior during VALIDATE.
- Compose Watch requires Compose 2.22.0 or later and supports source sync/restart/rebuild actions. It does not execute the plugin SDK build and Yalc publication as one ordered step. A source-triggered Strapi restart can race a running plugin build/publication; a full service image rebuild on every edit adds unnecessary work. Compose Watch sync/restart remains rejected; rebuild is now selected. Compose remains the service lifecycle manager.

### T007 gate: exact SDK and Yalc completion signal

Inspected the installed package sources for exact versions `@strapi/sdk-plugin` 6.1.1 and Yalc 1.0.0-pre.53. No tests or runtime commands were run for this inspection.

- SDK source `node_modules/@strapi/sdk-plugin/dist/index-CFvCHjAG.js`, `action$2` for `watch:link`, watches `./dist` for `ts,js,png,svg,gif,jpeg,css` and configures nodemon `exec: "yalc push --changed"`. Its `restart` listener logs “Pushing new yalc package...” when the child is launched; it does not indicate completion. The SDK only handles nodemon `quit`, `restart`, and `crash` and exposes no successful-child-exit handler or post-publication callback.
- Yalc source `services/strapi-host/node_modules/yalc/src/yalc.js` returns `publishPackage(...)` from its `push` handler. `src/publish.js` awaits store copy and, for `--push`, each `updatePackages` operation before returning; rejected operations propagate as command failure. However, `src/copy.js` returns `false` when `--changed` finds the same package signature, and `src/publish.js` then returns normally without publishing. So exit code 0 distinguishes command failure from successful command completion, but not actual publication from a successful no-op. Yalc exposes no structured publication result to the SDK watcher.
- Exact boundary: SDK build writes `dist`; nodemon sees a watched output change and starts `yalc push --changed`; this pre-execution restart notification is the only SDK event. Yalc completes or fails independently afterward. Neither the SDK event nor a zero exit status alone is a reliable “new package was published” signal for this supervisor contract.

**Historical T007 result: BLOCKED at checkpoint 37c26a21bb58b52782312d898de906ab110163a0.** The pinned sources do not expose a reliable signal confirming actual successful publication to the existing SDK watcher. Do not implement the DEV restart supervisor or proceed with T008 or later tasks until independent Architect Review resolves this gate (resolved by the Owner decision below). A timer or output-string parser would not resolve the missing signal and is prohibited by the approved task.

## Environment and dependency compatibility

| Component | Selected pin | Evidence / compatibility |
|---|---|---|
| Node.js | 22.23.4 | Commerce `.nvmrc`; package engine permits Node 22 only. Official Node image tag `22.23.4-bookworm-slim` exists. |
| Strapi | 5.67.0 | Commerce development dependency and existing clean-host integration target. |
| Plugin SDK | 6.1.1 | Commerce exact dev dependency; SDK supports Node >=18, and Commerce's narrower Node 22 engine remains authoritative. |
| TypeScript | 5.9.3 | Commerce exact dev dependency and existing acceptance guide. |
| React / React DOM | 18.3.1 | Commerce React dev dependency and the host peer-compatible release pinned by the current integration research. |
| PostgreSQL | 17.12 | PostgreSQL 17 is the Constitution's initial validation platform; exact official image tag `postgres:17.12-alpine3.24` exists. |
| Docker Compose | 2.22 minimum; 5.7.1 observed | Compose `up --wait` is required for the documented startup contract; the 2.20 release added the `wait` operation. Compose Watch 2.22 minimum now applies. |

The host package lock must be committed and used with `npm ci`. The versions are compatible by the repository's exact dependency/peer declarations and the existing Feature 001 target record; this is documentary compatibility, not a clean-container install or runtime proof. Docker tags are version tags rather than immutable digests; exact digest pinning is not required by current Owner scope and would add maintenance work. Revisit only if artifact/base-image immutability becomes an explicit release requirement.

## Compose reuse research

- ABS `deploy/commerce-compose.yml` (read-only) demonstrates a separate Commerce DB, PostgreSQL healthcheck, Strapi `depends_on: service_healthy`, local-only Strapi port, separate upload persistence, Node 22 image, and a frontend service. Those patterns are candidates; the frontend, ABS paths, volume names, and deployment settings are not reused.
- ABS also has a distinct production-oriented Compose file. It is not a template for Commerce DEV/VALIDATE and will not be modified.
- Docker Compose creates project-scoped default bridge networks and named volumes, allows an explicit project name, and supports host-IP port bindings. Two files run with separate project names therefore give a direct isolation boundary without custom network orchestration. Publish only Strapi ports on loopback; do not publish PostgreSQL.
- Compose `down` removes containers/networks but keeps named volumes by default. `down -v` removes named volumes. The user guide must document normal `stop`/`down` and omit destructive cleanup commands. No cleanup wrapper is needed.
- Compose env files can remain outside the repository. Compose secrets mount files read-only and grant per-service access, but Strapi host configuration would need `_FILE` support or custom secret-file reading. That additional host mechanism is not needed for this local workflow; use owner-only external env files, no secret values in Git/argv/logs, and note the host-Docker trust boundary.

## Existing test host and transition evidence

- `/mnt/build-ssd/Projects/.commerce-validation.DHUw7c/host` and `/mnt/build-ssd/Projects/.commerce-validation-f002.w9esmE/upgrade-host` are manually managed temporary host locations with generated boilerplate READMEs; no maintained shared Compose/Runbook lifecycle was found. The latter workspace has old PostgreSQL data/artifact state and an uninspected `.env`; do not reuse, print, or alter it.
- Its package metadata pins Strapi 5.67.0. Existing Feature 001–006 acceptance artifacts also show Owner-run package guards and protected synthetic data workflows. The presence of files/locks does not establish whether an old process is active.
- Transition decision: create new projects and volumes with new names and non-conflicting loopback ports. Do not copy data or adopt old paths. Before a future startup, Owner performs only a read-only port/container inventory. A conflict blocks start until the Owner chooses a safe port/transition. Old test hosts remain untouched; migration or retirement requires a separate explicit Owner-approved task.

## Architecture decision and alternatives

### Selected

Two Compose files/project names, each with a Strapi service and PostgreSQL service, independent default network, separate DB/uploads named volumes, external environment config, and a distinct loopback Strapi port. DEV uses native Compose Watch rebuild with SDK build/pack and host install/admin build in the image. VALIDATE uses a single SHA-guarded shell command to build/pack from the approved committed tree, install the exact package into a separate host, check installed entries/provenance, rebuild/restart Strapi, and wait for readiness.

### Rejected alternatives

1. **Compose Watch sync/restart as the entire DEV solution**: does not compile or publish the SDK package and can restart Strapi before generated `dist`/Yalc output is complete.
2. **SDK watch:link plus Yalc supervisor**: rejected after T007; no reliable completion signal.
3. **Manual local npm/yarn install and manual host process control**: conflicts with Compose lifecycle and the stated browser loop.
4. **Custom all-purpose orchestrator**: duplicates Compose. Only the exact-SHA package-update transaction remains a narrow script because Compose does not select a Git commit, pack the npm package, verify its hash against the installed package, and wait for Strapi readiness.
5. **Use an existing temporary host or share one database/upload directory**: risks state loss or environment contamination and defeats the required isolation.

## Open evidence limits

- No build or runtime test has proved the replacement Compose Watch rebuild cycle; Owner acceptance remains pending.
- No current runtime/port/process state was read for legacy hosts. Owner must perform the read-only preflight before eventual startup.
- Image tag existence and version/declaration compatibility do not prove the target container can build, install or run the package. Those checks remain pending.

## References

- [Commerce README](../../README.md), [`package.json`](../../package.json), [Feature 001 research](../001-commerce-catalog/research.md), [Feature 001 quickstart](../001-commerce-catalog/quickstart.md), [clean-host acceptance](../../tests/integration/clean-host-install.acceptance.md), and [`owner-host.ts`](../../tests/integration/helpers/owner-host.ts).
- ABS `deploy/commerce-compose.yml`, `deploy/commerce.Dockerfile`, and service package metadata were read only at ABS SHA `5335c3b0fb579f8868aeb6df1fd6030745d6ce47`.
- [Strapi plugin creation/linking guide](https://docs.strapi.io/cms/plugins-development/create-a-plugin), [`@strapi/sdk-plugin` 6.1.1](https://www.npmjs.com/package/@strapi/sdk-plugin/v/6.1.1), [Docker Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/), [Compose networking](https://docs.docker.com/compose/how-tos/networking/), [Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets/), [Compose 2.20 release](https://github.com/docker/compose/releases/tag/v2.20.0), [Node official image tags](https://hub.docker.com/_/node), and [PostgreSQL official image tags](https://hub.docker.com/_/postgres).

## Owner-approved architecture correction (2026-12-22)

At checkpoint `37c26a21bb58b52782312d898de906ab110163a0`, T007 blocked the original design. Owner approved native Compose Watch `rebuild` instead, accepting slower rebuilds to eliminate Yalc and custom supervision. The image build must complete SDK build, pack, host installation and admin build before Compose replaces DEV Strapi. Watch source/build inputs only; no generated output or secret paths. Start DEV with `up --build -d --wait`, then keep native `watch` running in a foreground terminal. Remove the checkpoint-only Yalc dependency and PATH addition if no longer needed. PostgreSQL, volumes, VALIDATE and all validation gates are unchanged. Source-level confirmation of the native rebuild failure boundary is required before proceeding; runtime proof remains Owner-owned.

### Current T007 gate: Compose Watch rebuild sequencing (Compose 2.22.0)

The Owner-approved design uses the native `develop.watch` action `rebuild`, whose minimum supported Compose release is 2.22.0. Checked the maintained [Compose Watch documentation](https://docs.docker.com/compose/how-tos/file-watch/) and [Compose Develop specification](https://docs.docker.com/reference/compose-file/develop/): `rebuild` builds a new image and replaces/recreates the running service; its documented behavior is equivalent to `docker compose up --build <service>`.

Inspected the tagged Compose v2.22.0 sources (static source review only):

- [`handleWatchBatch`](https://github.com/docker/compose/blob/v2.22.0/pkg/compose/watch.go#L1866-L1900) handles a rebuild event by calling `Up` with build enabled. The watch loop reports an application-start failure if that operation returns an error.
- [`Up`](https://github.com/docker/compose/blob/v2.22.0/pkg/compose/up.go#L494-L507) calls `create` and returns immediately on error; `start` is reached only after successful creation.
- [`create`](https://github.com/docker/compose/blob/v2.22.0/pkg/compose/create.go#L2271-L2295) calls `ensureImagesExists` and returns on error. The convergence/apply path that creates/replaces containers is reached only after image preparation succeeds ([later in create](https://github.com/docker/compose/blob/v2.22.0/pkg/compose/create.go#L2349-L2360)).

**Gate result: PASS for the required ordering.** Source confirms a failed image build returns before container convergence/replacement, and a successful build is a prerequisite to the replacement path. This establishes build-success ordering only. It does not guarantee that later container recreation, start, or application readiness succeeds; those outcomes remain Owner runtime validation under T025. No Compose or runtime command was executed by Codex. The original SDK/Yalc investigation above remains historical evidence for why the prior architecture was rejected.
