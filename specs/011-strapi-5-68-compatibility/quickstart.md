# Feature 011 Validation Guide (PLAN)

This document records completed F011 unit/source evidence and defines the later Owner validation boundary. It does not establish a separate Commerce runtime stand. Runtime installation/startup and applicable functionality checks belong in ABS F005 DEV/VALIDATE after the F011 static and unit/source gates. No dynamic command is authorized for Codex. Follow the [Feature 007 operations guide](../007-docker-compose-development-validation/quickstart.md) and the owning ABS procedures for approved-SHA package synchronization, environment identity, secret handling, and cleanup.

## Preconditions and isolation

1. Use the existing repository branch and exact candidate full SHA. Verify the source is clean and matches the SHA approved for the relevant check.
2. Activate the project-pinned Node `22.23.4` and verify `node -v` and `npm -v` report `v22.23.4` and `10.9.9`. Do not change project pins. Do not use force, legacy-peer-deps or overrides.
3. Do not start a Commerce runtime stand or use the Feature 007 Commerce DEV/VALIDATE environments for F011 runtime acceptance. Those existing instructions apply to guarded package synchronization and handling only where the ABS F005 workflow references them. Owner confirms ABS F005 environment identity and configuration before transfer or runtime action.
4. Before transfer to ABS F005 DEV or VALIDATE, require Architect static approval and successful mandatory unit/source gates for the exact F011 Commerce SHA. Use the Owner-approved ABS/Feature 007 approved-SHA package procedure, verify artifact provenance and ordinary peer dependency resolution, and record both Commerce and ABS SHAs plus environment/config identity. Stop on mismatch or uncertain provenance. Do not record secret values.

## IMPLEMENT dependency, unit, and source evidence

The following checks are recorded as completed for the approved implementation inputs. Do not rerun them while source, tests, manifests, lockfiles, toolchain, and relevant configuration remain unchanged:

1. **PASS** — Root and validation-host dependencies installed with ordinary peer resolution under Node `v22.23.4` / npm `10.9.9`; root Strapi `5.68.0`, Design System `2.7.0`, host Strapi `5.68.0`, and host `semver` `7.8.6` observed. No peer errors or unexplained duplicate Strapi framework/admin packages were reported. Lockfile changes and deduplication are described in the execution record below.
2. **PASS** — `npm run test:unit`: 170 passed, 0 failed. `npm run typecheck`: exit 0. Both results are associated with IMPLEMENT SHA `b58fa0be2885fde6f67083b9ee697028c32c46a4` through unchanged relevant inputs from execution SHA `b9ee2a5a262e84583b92e0757a8a7ef6b8768653`. Rerun affected checks only if source, test, dependency, lockfile, toolchain, or relevant configuration inputs change.
3. **PASS** — Manifest/lock JSON and `git diff --check` were checked during IMPLEMENT. Codex did not run host Strapi, Compose, DB, integration, E2E, or acceptance commands.

Report each check as inspected/executed/passed/failed/pending and bind it to the full implementation SHA. The 170/170 isolated unit PASS and typecheck PASS are associated with verified IMPLEMENT SHA `b58fa0be2885fde6f67083b9ee697028c32c46a4`. The commands executed on `b9ee2a5a262e84583b92e0757a8a7ef6b8768653`; `git diff --name-only b9ee2a5a262e84583b92e0757a8a7ef6b8768653 b58fa0be2885fde6f67083b9ee697028c32c46a4` shows only `quickstart.md` and `tasks.md`, with no changed test inputs. Do not state that the commands were rerun on b58fa0.

## Owner-run ABS F005 runtime validation (after Architect static approval and unit/source gates)

No separate Commerce runtime stand is created. The Owner transfers the exact approved Commerce artifact to ABS F005 only after F011 Architect static review and successful mandatory unit/source gates for that exact SHA. ABS F005 DEV installation/startup and applicable functionality are assessed as part of ABS implementation. ABS VALIDATE use follows ABS's own stage/review gates and its guarded approved-SHA update procedure. Reuse an existing acceptance result when it explicitly covers the Commerce invariant; record the source and evidence reference. Do not duplicate equivalent checks. Any uncovered applicable invariant remains pending.

### A. ABS F005 installation and startup

In the Owner-confirmed ABS F005 DEV context, install the transferred Commerce artifact using ordinary peer resolution and start Strapi through ABS's established workflow. Check plugin registration and startup, target package versions, and absence of unresolved peer conflicts. Record Commerce SHA, ABS SHA, dependency/environment identity, actual output, and any pending result. This checks installation on the target host; it is not an existing-Commerce-database upgrade check.

### B. Applicable functionality during ABS F005 development/validation

Check only applicable established Commerce behaviors while implementing ABS F005 and in the ABS-approved VALIDATE path: administration/authorization, Document Service lifecycle, public API contracts and sanitized output, slug reservation/lifecycle, media references, and relevant catalog workflows. Use existing Feature 001–010 contract and acceptance artifacts. Maintain a mapping from each checked Commerce invariant to the ABS evidence that covers it. Do not repeat equivalent checks; mark gaps pending.

### C. Deferred existing Commerce database upgrade

Do not perform an upgrade of an existing Commerce database from Strapi 5.67.0 as part of F011's current validation. Its preservation invariants and migration/failure behavior remain required but unverified. Any future validation requires separate Owner authorization and a guarded, supported 5.67.0 source baseline. ABS F005 clean-state checks do not satisfy this scenario.

## Cleanup and retained evidence

For Owner-run ABS F005 checks, follow the owning ABS/Feature 007 resource ownership and cleanup instructions. Record exact synthetic fixture and uploaded-object identities before creation. Remove only fixtures created solely for the check after evidence capture and verify removal. Keep logs and outputs needed for Architect review. Do not remove environment databases/volumes or unrelated/operator state and do not use broad pruning. If cleanup ownership or record identity is uncertain, leave it intact and report exact remaining resources with retention reason and next action for Owner. No existing-Commerce-database upgrade fixture/baseline is created for the deferred scenario.

## Completion evidence

The final evidence report must state the full Commerce and ABS SHAs, dependency resolution result, retained unit/source evidence, Owner-run ABS F005 results, environment/config identity, covered contract references, fixture cleanup, and pending or failed items. Existing Commerce database preservation delta and migration activity remain pending because that check is deferred. Do not claim full runtime or upgrade compatibility while required checks remain pending.

## IMPLEMENT execution record (2027-01-01)

### Scope and inspected artifacts

- Base: branch `feature/011-strapi-5-68-compatibility`, full SHA `dfe29b20133cc70389991619c41487c996a1ba36`; initial worktree was clean and tracked `origin/feature/011-strapi-5-68-compatibility`.
- Toolchain: loaded `/home/red/.nvm/nvm.sh`, ran `nvm use` from the repository root; observed Node `v22.23.4` and npm `10.9.9`. Root engine constraint remains `>=22 <23`; validation host pins Node `22.23.4` and npm `10.9.9`.
- Reviewed: repository `AGENTS.md`, Constitution, Feature 011 `spec.md`, `research.md`, `plan.md`, `tasks.md`, `data-model.md`, compatibility contract, this quickstart, and requirements checklist (16/16 checked). Spec Kit prerequisite check resolved this feature directory and required artifacts. No `.specify/extensions.yml` is present.
- Applied approved Engineering Standards set `1.0.0`, repository commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`; read `README.md` and `database-migrations.md`. The approved plan records no Commerce schema/data/seed migration; Strapi remains sole schema-sync owner. Runtime schema activity and preservation remain Owner evidence.
- Reviewed the npm scripts and isolated unit source. `test:unit` compiles local unit TypeScript and runs Node's built-in test runner; inspected unit sources did not reveal live service/database/container/runtime setup.
- No Owner runtime procedure was executed during IMPLEMENT. Applicable 5.68.0 installation/startup and functionality checks remain for ABS F005 after F011 static and unit/source gates. Existing Commerce database upgrade/preservation remains deferred.

### Implement checks

| Check | Result | Evidence / limits |
|---|---|---|
| Root dependency install and peer graph | PASS | Under Node `v22.23.4` / npm `10.9.9`, `npm ci --no-audit --no-fund` installed 1,736 packages with ordinary peer resolution. Actual root modules: Strapi `5.68.0`, Design System `2.7.0`. `npm ls @strapi/strapi @strapi/design-system --all` shows aligned `5.68.0` framework/admin packages and deduped Design System `2.7.0`; no peer errors. `legacy-peer-deps=false`, `force=false`. |
| Host dependency install and peer graph | PASS | `npm ci --no-audit --no-fund` in `services/strapi-host` installed 1,445 packages with ordinary peer resolution. Actual host modules: Strapi `5.68.0`, top-level `semver` `7.8.6`. `npm ls @strapi/strapi semver --all` shows Strapi packages requiring `semver@7.8.6` deduped to the host root; `sharp` also resolves that root copy. No peer errors. |
| Lockfile version changes | PASS | The root lock now changes only 25 `@strapi/*` package records to Strapi `5.68.0` / Design System `2.7.0` and six nested Strapi `semver` records from `7.7.4` to exact `7.8.6`. The host changes the same 25 Strapi records, raises root `semver` `7.7.4` → `7.8.6` as required by the Strapi graph, and removes `sharp/node_modules/semver` because npm deduplicates its `7.8.6` requirement to the host root. The prior 24 root and 23 host unrelated compatible transitive refreshes were restored to baseline versions; no other resolved version changes remain. |
| Manifest and lock JSON | PASS | Parsed root and host manifests and lockfiles using Node JSON parser; both `npm ci` runs accepted their lockfiles. |
| `git diff --check` | PASS | Exit 0. |
| `npm run test:unit` | PASS | After the fixture/mock correction, 170 tests passed, 0 failed. The suite compiles unit TypeScript and uses Node's built-in test runner; no live service/database/container/runtime setup was involved. |
| `npm run typecheck` | PASS | Under the pinned toolchain with target root dependencies installed, `tsc --noEmit` exited 0. |
| Owner ABS F005 installation/startup and applicable functionality | PENDING | Not run by Codex; follows F011 Architect static review and successful mandatory unit/source gates, then ABS's own stage gates. |
| Existing Commerce database 5.67.0→5.68.0 upgrade and preservation | DEFERRED / PENDING | No baseline or upgrade was run. Data-preservation requirements remain; separate Owner authorization and evidence are required before any compatibility claim for this path. |

### Candidate identity and delivery status

The nine corrected fixtures/mocks represent the existing slug contracts and reservation boundaries; every test assertion remains. The 170-test suite and typecheck passed with the target dependencies installed. Verified implementation SHA: `b58fa0be2885fde6f67083b9ee697028c32c46a4`. Test execution SHA: `b9ee2a5a262e84583b92e0757a8a7ef6b8768653`; through b58fa0 only quickstart/tasks documentation changed, so the tested source, tests, dependencies, and relevant configuration inputs were unchanged. This evidence is carried to b58fa0 and is not represented as a rerun there. No runtime, integration, E2E, database, Docker, Strapi-host, ABS, or VPB work was performed. ABS F005 runtime evidence, existing Commerce database upgrade/preservation, environment/config identity, and Owner-run cleanup remain pending; upgrade validation is deferred.
