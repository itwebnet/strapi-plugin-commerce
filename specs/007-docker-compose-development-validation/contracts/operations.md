# Feature 007 Environment Operations Contract

**Status**: IMPLEMENT artifact, pending independent Architect review.

## Public operator commands

Commands below describe the implemented root Compose files and owner-only external environment files. Dynamic execution remains an Owner responsibility after Architect review.

| Operation | DEV | VALIDATE | Expected result |
|---|---|---|---|
| Start and wait for readiness | `docker compose --project-name commerce-dev --file compose.dev.yaml up --build --detach --wait` | First activation: `./scripts/commerce-validate-update.sh <full-approved-sha>`; subsequent start: `docker compose --project-name commerce-validate --file compose.validate.yaml up --detach --wait` (requires retained successfully installed artifact) | Required services run/healthy; command fails on timeout or unhealthy service. Host endpoints remain loopback-only. |
| Stop, retain data | `docker compose --project-name commerce-dev --file compose.dev.yaml stop` | `docker compose --project-name commerce-validate --file compose.validate.yaml stop` | Containers stop; database and uploads volumes remain. |
| Remove containers/network, retain data | `docker compose --project-name commerce-dev --file compose.dev.yaml down` | `docker compose --project-name commerce-validate --file compose.validate.yaml down` | Project containers/networks are removed; named volumes remain. |
| Status | `docker compose --project-name commerce-dev --file compose.dev.yaml ps` | `docker compose --project-name commerce-validate --file compose.validate.yaml ps` | Service state and health are visible. |
| Follow Strapi logs | `docker compose --project-name commerce-dev --file compose.dev.yaml logs --follow --tail=100 strapi` | `docker compose --project-name commerce-validate --file compose.validate.yaml logs --follow --tail=100 strapi` | Shows Strapi lifecycle/readiness errors; environment secrets must not be logged. |
| Update Commerce | Keep `docker compose --project-name commerce-dev --file compose.dev.yaml watch` running in a foreground terminal. Native rebuild compiles, packs, installs and builds the host image before replacing DEV Strapi; failed builds must not replace it. | `./scripts/commerce-validate-update.sh <full-approved-sha>` | The single command builds from the approved committed SHA, packs/identifies the package, installs/rebuilds/restarts Strapi and checks readiness. |
| Unit tests (separate) | `npm run test:unit` (host, no containers) | Not a package runtime update operation | Isolated unit suite; Codex may run in IMPLEMENT only. |
| Typecheck (separate) | `npm run typecheck` (host, no containers) | Not a package runtime update operation | Non-runtime source check; Codex may run in IMPLEMENT only. |

The exact internal container paths and service names are implementation details, but the public command surface and semantics above are binding. If implementation changes the names, it must update this contract, `quickstart.md`, README and AGENTS references consistently.

Compose 2.22.0 or later is required. DEV image layers cache host and Commerce dependency installation before source copies. Native Compose Watch watches Commerce and host build inputs and uses `action: rebuild`; `.dockerignore` excludes generated output, dependencies, tests/spec artifacts and secret files. The Commerce package is built and packed, installed into the Strapi host, and the Strapi admin is built as part of the DEV image build. Watch must run in a foreground terminal and is stopped with Ctrl-C. It does not target VALIDATE.

## VALIDATE update input and output

**Input**: Exactly one full 40-character approved Commerce Git commit SHA. Approval is supplied by the Architect/Owner gate, not inferred from a branch tip or working tree. The script confirms the commit exists in the authorized Commerce repository and packages only tracked content from that commit.

**Successful output must identify**:

- source commit SHA;
- package name `strapi-plugin-commerce` and package version from the package manifest;
- npm tarball SHA-256;
- installed package metadata/entrypoint comparison against that tarball;
- Strapi version;
- Strapi health/readiness and the `GET /api/commerce/catalog/categories` Commerce route check outcomes.

**Exit/error contract**:

- `0`: package identity checks match and Strapi plus the Commerce plugin are ready at the reported SHA/digest.
- nonzero: invalid or unavailable SHA, repository/remote mismatch, build/pack/install failure, artifact mismatch, Strapi restart failure, readiness timeout, or plugin route failure. Never print secret values or report success for partial completion.
- Failure may leave Strapi unavailable until retried, but must preserve existing PostgreSQL/uploads volumes and must retain the failing non-secret provenance/error summary for diagnosis.

The script must not checkout/reset/rebase/stash the contributor's current worktree, alter the approved remote, modify files outside task-owned temporary/artifact locations, start DEV, or perform destructive cleanup. A cleanup operation is not part of this command.

Ordinary VALIDATE start must fail if no valid retained installed artifact/provenance exists; first activation uses the explicit approved-SHA update. The artifact and provenance are retained under the external VALIDATE state path, and the installed host dependencies/package and built admin are retained in a VALIDATE-only local image; ordinary start never pulls or builds that image. They survive down/up without rebuilding from the working tree. Build the candidate image completely before replacing Strapi; do not mutate running container dependencies. DEV and VALIDATE both use HTTP healthchecks.

DEV watch is active only while the native watch process runs. Stop watch with Ctrl-C before ordinary stop/down. No Yalc or custom supervisor.

## Isolation and persistence contract

- Project names, environment config, service networks, host ports, database volumes and uploads volumes are distinct for DEV and VALIDATE.
- Only Strapi is published to `127.0.0.1`; PostgreSQL is reachable only from its own Compose network.
- Normal stop/down/restart/package update never passes volume-removal flags and never mounts a legacy, ABS or PROD data path.
- Synthetic data markers remain attached to their originating environment across ordinary lifecycle operations.
- No command silently imports or removes state from an old test host.
