# Feature 009 Validation Plan (Owner-run dynamic checks)

This file defines future proof scenarios. It is not a command guide and no check here was run during PLAN. Owner runs integration, upgrade, database, Strapi, Docker, and runtime acceptance only after the exact revision receives Architect static approval and all required unit/source checks pass. Use the Feature 007 isolation and guarded validation workflow; never use ABS, PROD, or legacy test-host data.

## Source and unit evidence (Codex during IMPLEMENT)

- Pure unit checks for native UID configuration, generated missing values, manual value retention, rename stability, numeric suffix collision selection, and draft versus published transition behavior.
- Unit checks for reservation ownership: same owner reuse; rejection of a different owner; type isolation; direct historical-to-current resolution; no chain/cycle representation; 404 state mapping.
- Unit checks for publication failure rollback contract and public DTO compatibility. Keep tests isolated from live services and real databases.
- Non-runtime source checks for schema UID options, unique composite index, route registration/order, DTO projections, and unchanged documentId route contracts.
- Do not mark any DB-backed test as unit based only on its suite name. Codex does not run retained-data upgrade, integration, or runtime checks.

## Owner-run retained-data upgrade proof

Pin and record the exact starting code revision and isolated environment. Capture before-state for each logical category, collection, and brand: documentId, locales, draft/published existence, slug values, user content, media, relations, visibility settings, and relevant counts. Upgrade with a representative retained catalog containing duplicate names, draft-only entities, published entities, existing Brand slugs, and differing draft/published content. Capture the same after-state.

Pass criteria:

1. All prior documentIds, statuses, content, relation targets, media, visibility settings, and existing Brand slug values are unchanged.
2. Missing Category/Collection UIDs are generated from the corresponding names; colliding values use unique numeric suffixes without cross-document collisions.
3. Only current published slugs are initially reserved; draft-only values and nonexistent prior history are absent from reservations.
4. No relation points to a different logical object and no catalog document is replaced.
5. A second startup/retry is idempotent and does not alter established values or reservations.
6. Failure injected during backfill leaves no partially committed slug/reservation state and prevents the app from serving the incomplete catalog.

## Owner-run behavior and public contract

Exercise each type independently (Category, Collection, Brand):

- Create from name, manually edit UID, rename without slug edit, then verify the UID remains stable.
- Save changed draft slug while currently published; confirm current public lookup remains on the published slug and draft value has no reservation/public response.
- Publish the changed slug; confirm new slug resolves, old slug also resolves directly to a DTO whose slug is the new current value, and frontend issues a single 301. Inspect response behavior to rule out chain or cycle.
- Attempt same slug on another logical object in draft and publish paths, including concurrent requests; verify no second owner succeeds. Verify same document's draft/published variants do not conflict and same-owner historical reuse succeeds.
- Inject publication failure and confirm prior published slug and complete reservation set remain unchanged.
- Unpublish: current and historical lookup return 404 while reservations remain. Republish the same object and confirm they resolve again.
- Physically delete an object: all its slugs return 404 permanently and remain unavailable to other objects.
- Confirm generic visibility/availability restrictions and draft confidentiality are preserved.
- Run all existing documentId route scenarios; compare existing Brand DTO and route behavior, allowing only approved additive Category/Collection `slug` fields.

## Evidence to retain

Record source SHA, environment/config identity, guarded command/output, before/after snapshots, and scenario outcomes. A passing schema sync or row count alone is insufficient proof of business-data and relation preservation. Preserve prior Feature 007 open validations and do not mark them complete here.
