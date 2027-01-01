# Feature 011 Validation Guide (PLAN)

This document defines the minimum validation path for implementation and acceptance. No commands in the dynamic sections are authorized for Codex. Follow the [Feature 007 operations guide](../007-docker-compose-development-validation/quickstart.md) for environment startup, secret handling, approval-SHA package synchronization, and cleanup rules.

## Preconditions and isolation

1. Use the existing repository branch and exact candidate full SHA. Verify the source is clean and matches the SHA approved for the relevant check.
2. Activate the project-pinned Node `22.23.4` and verify `node -v` and `npm -v` report `v22.23.4` and `10.9.9`. Do not change project pins. Do not use force, legacy-peer-deps or overrides.
3. Use only the existing Feature 007 `commerce-dev` / `commerce-validate` isolated configurations. Confirm identity and state first. Do not mount or alter legacy test-host data, ABS or production. Do not reset or prune persistent volumes. If the required clean/5.67 source state is unavailable, stop and ask Owner for direction.
4. Capture baseline and post-upgrade evidence in the existing validation evidence location. Record source SHA, config/environment identity, DB state summary, output and fixture cleanup results. Do not record secret values.

## Codex-permitted implementation gates (later stage)

Run only after authorized implementation, under the exact pinned toolchain and exact candidate SHA:

1. Ordinary npm dependency resolution for root and validation host, without peer bypass. Confirm the graph has Strapi `5.68.0`, Design System `2.7.0`, no unresolved peer errors and no unexplained duplicate Strapi admin/framework packages.
2. Run the existing isolated unit suite (`npm run test:unit`) and TypeScript/source checks (`npm run typecheck`) from repository root. Inspect package scripts first and do not invoke an aggregate command that may run integration/runtime work. Reuse unchanged unit test evidence only when its source and relevant dependency inputs are identical; a Strapi dependency update invalidates the existing baseline, so rerun the unit suite for this revision.
3. Run documentation/diff and lockfile consistency checks as applicable. Codex does not run host Strapi, Compose, DB, integration, E2E or acceptance commands.

Report each check as inspected/executed/passed/failed/pending and bind it to the full implementation SHA.

## Owner-run dynamic scenarios (after Architect static approval and unit/source gates)

### A. Clean 5.68.0 install

Use the isolated DEV environment only when its state is verified clean or disposable by its owner. Install the approved package with ordinary peer resolution, build/start Strapi through the Feature 007 documented workflow, and verify plugin registration, Admin navigation and representative catalog workflows. Confirm target versions and no unresolved peer conflict. Preserve environment identity and resulting evidence.

### B. Existing 5.67.0 upgrade and preservation

Use the isolated VALIDATE environment only when it contains an approved supported 5.67.0 state. Before update, capture exact baseline counts and identifiers for Category, Product, Variant, Brand and Collection records/versions; fields and commercial values; relations and membership; media rows, provider objects/bytes and associations; publication states; user/role/permission and operator settings; slug reservation rows/index behavior; and Feature 009/010 Core Store markers. Apply only the Feature 007 approved-SHA update procedure, with a single new-version migration leader and no concurrent old writers. Capture actual startup/schema migration output and compare the baseline after startup. Required outcome: zero unintended loss, re-keying, changed values, detached media, changed publication states, marker mutation, or widened authorization.

If startup fails, do not report success or blindly retry. Establish actual DB/schema and process state, preserve logs and source state, then follow the project's incident/recovery authority.

### C. Targeted behavior coverage

On the approved 5.68.0 candidate, check only the changed/relevant surfaces plus existing binding contracts:

- authorized and denied Content Manager relation reads for representative catalog relations and category hierarchy;
- representative document updates, draft/publish and lifecycle invariants;
- public OpenAPI route/request/response/status/error/visibility compatibility and no raw internal DB keys in sanitized output;
- slug edit, collision/reservation, published URL and historical reservation behavior using Feature 009/010 contracts;
- upload/media retrieval, relations and retained bytes under configured upload security rules.

Reuse existing Feature 001–010 contract and acceptance artifacts. Do not repeat unrelated historical scenarios unless evidence shows they cover a changed boundary.

## Cleanup and retained evidence

Record exact synthetic fixture and uploaded-object identities before creation. Remove only fixtures created solely for this run after evidence capture and verify their removal. Keep logs, before/after summaries and outputs needed for Architect review. Do not remove environment databases/volumes or unrelated/operator state and do not use broad pruning. If cleanup ownership or record identity is uncertain, leave it intact and report exact remaining resources with retention reason and next action for Owner.

## Completion evidence

The final report must state the full SHA, dependency resolution result, unit/source checks, Owner dynamic results, data preservation delta, environment/config identity, any migration observed, fixture cleanup, and pending or failed items. Do not claim compatibility while required checks remain pending.
