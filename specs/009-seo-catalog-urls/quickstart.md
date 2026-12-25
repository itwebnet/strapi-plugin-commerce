# Feature 009 Validation Plan

This is the Owner's future dynamic validation guide. No Strapi, database, Docker, upgrade, integration, or runtime scenario is executed by Codex. Owner runs those only after Architect static review and required unit/source checks for the exact revision.

## Codex during IMPLEMENT: isolated unit/source evidence

- Native UID service selection from `name`, no regeneration on rename, manual UID retention, missing-name draft behavior, and collision suffix ordering.
- `normalizeBrandValue` key equality, type scope, same-document draft/published exemption, other-document conflict, historical same-owner reuse, and permanent owner conflict.
- Action lifecycle contract for draft create (with `create(status=published)` rejected as `EXPLICIT_PUBLICATION_REQUIRED`), update, explicit publish, unpublish, discardDraft, clone and delete; draft create makes no permanent reservation, and failure from reservation insert rolls back explicit publication and reservation state.
- Read resolution maps current/history key to current published owner DTO, returns generic 404 for unavailable state, and uses the existing eligibility/projection result.
- Source checks: internal model is registered before database-model build; composite index is unique; no reservation content type or public CRUD routes exist; route order and OpenAPI match; all Category projection shapes add slug; collection detail and Brand DTO stay compatible.
- Only isolated tests without real services or DB can be run by Codex. Do not classify a live database test as a unit based on its suite name.

## Owner: serialized retained-data upgrade

Use the Feature 007 guarded isolated environment and synthetic retained catalog. Record the full source commit SHA and exact environment/config identity with before/after evidence. Stop old Commerce writers. Start one new-version instance as the schema-sync/backfill leader, then start replicas only after bootstrap succeeds. Do not attempt simultaneous migration-start instances or mixed old/new writers.

Before and after, capture physical draft/published rows for Category, Collection and Brand: physical row ids, documentId, locale, names, UIDs, publishedAt/status, attributes/content, relation and media targets, visibility settings, and relevant counts.

Include at least:

- Existing published and draft versions with differing names/content and missing Category/Collection slugs.
- Same-name rows across logical documents, names whose generated candidate collides with an existing `-N` slug, and a draft/published pair on one documentId.
- Incomplete draft with missing/blank name, slug absent and slug present.
- Existing Brand values with mixed case, and current published Brand values.
- Current published rows whose draft slug differs; draft-only rows; existing relations and category hierarchy.

Pass criteria:

1. Strapi schema sync adds only the intended columns/model table/index; the single sync diff is committed transactionally.
2. The targeted physical-row update preserves every physical id, documentId, locale, publishedAt, content, status, relationship, media reference and non-slug field. Existing Brand UID values remain byte-for-byte unchanged.
3. Missing Category/Collection slugs get native name-derived values; generated collisions resolve deterministically without changing any pre-existing value. Blank-name drafts remain slugless and create no reservations.
4. Initial reservation keys include current published slugs only. Draft-only and inferred earlier values are absent. Same-document D&P values do not conflict; different documentIds do.
5. A backfill transaction failure leaves no partial slug values, reservation rows or completion marker. Restart with the same code revision retries successfully. Second successful startup is idempotent.
6. A second app instance started only after the leader succeeds sees the completed version and serves normally. The upgrade procedure demonstrably prevents a second concurrent schema-sync leader and old-version writers.

## Owner: CRUD, publication, bulk, uniqueness

Exercise Category, Collection and Brand separately:

- Create with a nonblank name and absent slug via Content Manager and Document Service; confirm generated UID and manual edit. Save incomplete draft without a name; confirm no fabricated model-name slug. Add name later and save without UID; confirm native generation. Rename with an established UID; confirm stability.
- Save a changed slug in draft while a published row exists; current public lookup remains unchanged and no new history key appears.
- Publish the changed slug; old and new normalized keys resolve directly to current published DTO. Inject a reservation insert failure and verify publication plus ledger both roll back.
- Reject collisions against drafts, published rows and history for a different documentId, including case-only Brand-equivalent values. Permit same-document draft/published value and same-owner historical reuse. Verify numeric suffix for a generated collision and rejection for an explicitly supplied duplicate.
- Verify native draft create succeeds without a permanent reservation and `create` with `status: published` is rejected with `EXPLICIT_PUBLICATION_REQUIRED` without creating a reservation. Then test update, explicit publish, unpublish, discardDraft, clone, delete, and Content Manager bulk publish/unpublish/delete. Verify every supported operation traverses the Commerce lock/middleware and successful explicit publication reserves its slug atomically. A clone with an inherited conflicting slug must be rejected unless a unique new value is supplied.
- Unpublish returns 404 for all owner keys but keeps them reserved. Republish restores lookup. Delete returns 404 permanently and another object still cannot claim those keys.

## Owner: public API contract

Test exact route/DTO shapes from [contracts/openapi.yaml](contracts/openapi.yaml):

- Category list, Category Detail category and children, Category Tree nodes, and nested `Product.category` each include required slug; all other existing Category fields remain.
- Collection list adds slug. Collection documentId detail and slug detail both retain `documentId`, `name`, `products`, and the existing `meta`; Product and Variant eligibility, media filtering, Brand embedding and pagination remain the Feature 001/003/008 behavior.
- Brand list/detail and Product Brand DTO remain unchanged.
- Each current and historical slug lookup uses the same public projection as its documentId detail operation while holding one shared catalog read lock for reservation lookup and entity resolution.
- Upper/lowercase valid UID routes resolve under the Feature 008 normalizer; response `data.category.slug` for Category, `data.slug` for Collection and Brand supplies exact current case. UID-invalid or overlong path values return generic 400. Valid unknown, draft-only, unpublished, deleted or ineligible values return the same generic 404. DB/lock failures return generic 503. Existing query parameter rules remain type-specific.
- Compare path slug to returned current `data.category.slug` for Category, `data.slug` for Collection and Brand; consuming frontend performs one direct 301. Commerce does not issue redirects, and no slug chains/cycles are stored.

## Evidence to retain

Record full source SHA, environment/config identity, guarded command/output, before/after physical-row snapshots and scenario results. A schema-sync exit code or row count alone does not establish business-data preservation. Do not mark the prior Feature 007 or other open Commerce checks complete.

## Codex IMPLEMENT evidence

Executed with Node.js 22.23.4 and npm 10.9.9 on the Feature 009 implementation tree:

- `npm run unit:compile` — PASS; compiles the isolated unit test TypeScript project only.
- Targeted `node --test` of `catalog-slug-backfill.test.js`, `catalog-slug-mutation.test.js`, `catalog-slug-reservation.test.js`, `category-hierarchy.test.js`, `collection-lifecycle.test.js`, and `public-catalog.test.js` — PASS (44 tests; no live service, database, container, Strapi, or deployed runtime).
- `npm run typecheck` (`tsc --noEmit`) — PASS; non-runtime source/type check.
- Owner-only checks in this quickstart — NOT RUN; pending Architect static approval and Owner execution.
