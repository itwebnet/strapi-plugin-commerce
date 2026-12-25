# Feature 009 Research and Plan Correction Decisions

**Strapi source**: installed and lockfile version 5.67.0. All `node_modules/@strapi/...` references below are the exact local package source for that version.
**Commerce source baseline**: `a689cad880518be3a0dda1500ac6dc1689de72f2`.
**PLAN correction baseline**: `dfc320c1580acba8c36c7e7139493f201e244303`.
**Engineering Standards**: version 1.0.0, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`.

## Schema, backfill, and compatibility

### Exact lifecycle ordering

- `node_modules/@strapi/core/dist/Strapi.js`, `Strapi.bootstrap()`: calls `this.db.init({models})`; calls `await this.db.schema.sync()`; initializes routing; then calls `runPluginsLifecycles(BOOTSTRAP)`; server listen occurs later. Thus registered schema exists before plugin bootstrap, and a thrown bootstrap prevents startup completion.
- `node_modules/@strapi/core/dist/domain/module/index.js`, `createModule().bootstrap()`: calls the plugin module's exported `bootstrap({strapi})`. Plugin `register()` runs before `Strapi.bootstrap()` and before database model construction.
- `node_modules/@strapi/core/dist/registries/models.js`, `registry.add(model)`: collects internal `@strapi/database` Models before database models are built. Exact built-in pattern: `node_modules/@strapi/core/dist/providers/coreStore.js` adds `strapi::core-store`; `providers/webhooks.js` adds the webhook model. `Model` metadata in `node_modules/@strapi/database/dist/types/index.d.ts` accepts `tableName`, attributes and `indexes`. Use this mechanism for the reservation table; it is not a Content Type and does not create Content Manager/API routes.
- `node_modules/@strapi/database/dist/schema/index.js`, `sync()/syncSchema()`: compares persisted/current schema, calculates diff, and calls the schema builder. `schema/builder.js`, `updateSchema()`: performs `createTables`/alter operations inside `db.connection.transaction`. Added slug columns/table/index therefore belong to Strapi schema sync; backfill can safely run after it.

### Locking and concurrent startup

Commerce's `server/src/services/catalog-transaction.ts`, `withCatalogTransaction()`, obtains PostgreSQL transaction advisory lock `(1668246893, 1)` after a Strapi transaction begins and enforces READ COMMITTED. It protects only code that calls the Commerce helper. `Strapi.bootstrap()` reaches schema sync before the Commerce plugin lifecycle, and Strapi `schema/builder.js` has its own DDL transaction but no call to the Commerce advisory lock. Therefore the Commerce lock does **not** protect schema sync or concurrent schema diff calculation. The Strapi source establishes transactional DDL, not cross-process serialization of multiple app starts.

Concrete supported upgrade condition: stop all old Commerce writers, start exactly one new-version instance as schema/backfill leader, and release replicas only after bootstrap succeeds. Simultaneous migration-start instances and mixed old/new writers are unsupported. The advisory lock serializes the backfill and later plugin writes but cannot repair an earlier competing schema-sync race. If the deployment cannot provide this one-leader sequence, that deployment is not supported by this plan; no custom pre-sync lock is claimed.

### Physical D&P data update

- `node_modules/@strapi/core/dist/services/document-service/repository.js`, `create()`: creates a draft, then if `status === 'published'` invokes internal `publish()`. `update()` targets the draft version and optionally calls `publish()` only for published status (Commerce guard disallows that status). `publish()` reads drafts and old published rows, deletes old published physical rows, creates new published physical rows, and resynchronizes relations. `unpublish()` deletes published physical rows. `discardDraft()` deletes drafts and recreates them from published rows. `deleteDocument()` deletes the document's physical versions.
- Consequence: using Document Service to backfill a published row would republish, change publishedAt/physical ID, and exercise relation-copy/remapping. Do not use it for migration. After Strapi schema sync, enumerate physical rows with `strapi.db.query(uid).findMany()` and update only the missing `slug` scalar by physical `id` using the active `trx(tableName).where({ [idColumn]: physicalId }).update({ [slugColumn]: slug })`, with table/column identifiers taken from Strapi metadata. This writes one column on one exact physical row, not a logical D&P publish operation, and does not touch `updatedAt`, relations, components, media, documentId, locale, or publishedAt.
- For a blank/missing draft name, skip generation and leave slug null; this preserves an incomplete draft and invents no name-based URL. A later name-bearing write can get a UID. For a published row missing both usable name and slug, preserve the invalid existing row and publication state; current eligibility already excludes invalid Category names, and Collection public projection requires a nonblank name. No address or fake reservation is introduced.
- Deterministic collision order and suffix algorithm are in [data-model.md](data-model.md). Existing values are loaded into the occupied set before allocation. The whole update is one transaction, so retry after failure sees either all old values/empty reservations or all committed values/reservations.

### Version marker and Engineering Standards

The Strapi internal model registry and schema sync remain the single owner of the reservation table and catalog UID columns. For the one data backfill, use Strapi Core Store's existing per-database persistence: `node_modules/@strapi/core/dist/services/core-store.js`, `createCoreStore().set()`, with `{ type: 'plugin', name: 'commerce', key: 'catalog-slug-backfill-v1', value: true }`. It uses `strapi.db.query('strapi::core-store')`, which participates in the active transaction. Commit the marker only after backfill rows and reservations succeed in that same transaction. The marker is durable and inspectable per database; a later backfill has a new version key. This avoids an additional migration runner and makes a rollback retryable.

The approved `database-migrations.md` 1.0.0 allows a Strapi-owned schema lifecycle as a coordinated exception when one schema owner and equivalent verifiable history/guarantees are preserved. The above combines Strapi schema history with one versioned data-completion marker and transactional idempotent state. Future implementation must retain source-state and before/after business-data evidence. Architect review should assess this exact exception. If the marker/state is judged insufficient migration history, stop before TASKS; don't add Flyway or a custom framework silently.

## UID generation, format, and Brand uniqueness

- `node_modules/@strapi/content-manager/dist/server/services/uid.js`, `generateUIDField()`: reads `targetField`, calls `@sindresorhus/slugify` with UID options, then `findUniqueUID()`. `findUniqueUID()` checks draft documents only and appends `-1`, `-2`, etc. Source comments explicitly acknowledge draft-only checking can collide at publish.
- `node_modules/@strapi/content-manager/dist/admin/pages/EditView/components/FormInputs/UID.js`, `UIDInput`: default generation query is skipped when `required` is false (`skip` condition includes `!required`); manual input remains validated by default `UID_REGEX = /^[A-Za-z0-9-_.~]*$/`. `node_modules/@strapi/core/dist/services/entity-validator/validators.js`, `uidValidator()`: for published values, enforces an attribute regex or the same default pattern; Draft values return before regex checking.
- Category/Collection UID remains optional so drafts without names can be saved. Therefore call the native UID service from the existing Commerce Document Service middleware on create/clone/update when the effective name is nonblank and neither a supplied nor an existing UID is present; this produces Strapi's targetField slugification. After that, Commerce must apply its stronger checks against published rows and history. This does not rely on the Content Manager availability endpoint as the uniqueness authority.
- Brand contract `specs/008-commerce-brands/spec.md` FR-002 and `server/src/services/catalog-integrity.ts`, `normalizeBrandValue()`: values compare as NFKC, trim, lowercase, then NFKC; `findBrandConflict()` excludes same `documentId`. `catalog-mutation.ts::validateRecord()` checks Brand name and slug against all draft and published versions. Reservation `slugKey` uses the same normalizer, and the same logical-document exemption remains. Don't modify existing Brand UID data.

## Exact write paths and transaction coverage

### Commerce boundary

`server/src/register.ts` calls `registerCatalogMutationBoundary()`. `server/src/services/catalog-mutation.ts::registerCatalogMutationBoundary()` registers one `strapi.documents.use` middleware for guarded Commerce UIDs and actions `create`, `update`, `delete`, `publish`, `unpublish`, `discardDraft`, `clone`. It enters the exclusive `withCatalogTransaction` before prevalidation, `next()`, and postconditions. This is the implementation location for slug candidate generation/checks and post-publish reservation inserts.

Strapi 5.67.0 `node_modules/@strapi/core/dist/services/document-service/middlewares/middleware-manager.js`, `wrapObject()`, creates a context with the repository method as `context.action` and invokes registered middleware around the method. Each write repository method is wrapped with `wrapWriteInTransaction` (`document-service/common.js`), which uses a savepoint when nested. Commerce's outer savepoint covers the whole preflight/native write/ledger/postcondition callback; a failed ledger insert rejects the operation and restores both. Do not run sibling writes concurrently inside one transaction; Strapi source documents transaction/savepoint rollback interactions for `Promise.allSettled` in `common.js`.

### Action-by-action coverage

- `create`: support draft creation only. Preflight generated/manual UID and check uniqueness, but create no permanent reservation. Preserve Commerce's `EXPLICIT_PUBLICATION_REQUIRED` rejection for `create(status: 'published')`; do not change the existing publication mechanism. On a later successful explicit Publish, reserve the published key in that publication's existing transaction/savepoint.
- `update`: Content Manager document-manager forces status draft; existing Commerce guard explicitly rejects `update` with `status: 'published'`. Validate both draft/published values across other logical owners; no history insertion for draft edits.
- `publish`: preflight the saved draft and old published slug under lock; call native publish; record new and retained previous keys afterward in the same transaction.
- `unpublish`: native published row removal changes lookup visibility, never the ledger.
- `discardDraft`: native draft replacement does not turn intermediate values into history; retain current/old published keys.
- `clone`: native `repository.clone()` copies the source draft into a new documentId and overlays `params.data`. Middleware sees the original source documentId and clone params before next, so preflight must treat it as a new owner and reject an inherited conflicting slug unless a unique new value is supplied. Post-validate the returned new documentId.
- `delete`: keeps reservation rows. Existing Category/Product/Brand/Collection lifecycle cleanup remains as-is.
- Bulk: `node_modules/@strapi/content-manager/dist/server/services/document-manager.js::publishMany()` and `unpublishMany()` iterate sequential Document Service calls inside a DB transaction. `controllers/collection-types.js::bulkDelete()` delegates to document manager deleteMany, which also iterates Document Service delete calls. Each document action passes Commerce middleware. There are no bulk create/update methods in the Document Service repository API.
- Current Commerce direct internal Category placement writes call `strapi.documents(UIDS.category).update()` from `category-tree-admin.ts`, so they pass through the same middleware. Search found no direct `strapi.db.query(...).create/update/delete` writes for Category, Collection, or Brand in `server/src`.

The permanent unique index covers reservation inserts under all processes. Draft/published non-reservation uniqueness is enforced by complete version scan plus the existing global exclusive lock across supported Document Service writes. Direct low-level DB writes by arbitrary application code are not supported public/admin write APIs and cannot be guaranteed by a Document Service middleware; do not claim otherwise.

## Public DTO and API evidence

### Current projections (Commerce source)

- `server/src/services/public-catalog.ts::projectCategory()` returns `{ documentId, name, attributes, media }`. It is used in category list, category detail root/children, category tree, and Product category. Add `slug` to this one projector to update all those places consistently.
- `projectCategoryTree()` returns `{ category: projectCategory(...), children }`; category detail in `readPublicCatalog()` returns `{ category: projectCategory(selected), children }`.
- Collection list projection in `readPublicCatalog()` returns `{ documentId, name }`. Collection detail returns `{ data: { ...collection, products }, meta }`, where each product uses `projectProduct()`. Both list and detail must get `slug`; detail must retain products/meta.
- `projectBrandDto()` returns `{ documentId, name, slug, logo, description? }`; Brand response is unchanged.
- `projectProduct()` embeds `category: projectCategory(...)` and optional projected published Brand. Therefore adding slug to `projectCategory` adds it to all nested Product categories without a second projection.
- `catalog-transaction.ts::withReadLock()` wraps one shared PostgreSQL advisory lock. `readPublicCatalog()` already runs its complete map building/projection inside one call to `withReadLock`; put reservation lookup and documentId resolution inside that callback and reuse maps/projectors. Do not nest a second `readPublicCatalog` call/lock.

### Prior contracts and exact additive output

- Feature 001 `contracts/openapi.yaml`: Category `{documentId,name,attributes,media}`; Product embeds Category and includes `documentId,name,attributes,category,variants,media` plus optional Brand added by Feature 008.
- Feature 003 `contracts/openapi.yaml`: Collection list `{documentId,name}`; detail response `{data:{documentId,name,products},meta}` with existing product eligibility, membership, pagination and generic 404. Feature 009 adds only `slug` to Collection and preserves all detail fields.
- Feature 008 `contracts/openapi.yaml`: Brand `{documentId,name,slug,logo?,description?}`; Product's optional Brand projection remains unchanged.
- Exact Feature 009 additive response shapes and 400/404/503 errors are in [contracts/openapi.yaml](contracts/openapi.yaml).

### Route order, key validation, and response semantics

Existing routes are in `server/src/routes/catalog.ts`. Register each `/catalog/{type}/by-slug/:slug` before the existing variable `/:documentId` detail route. Segment counts and static `by-slug` also prevent matching the existing `/:documentId/products` path; static-first order makes precedence explicit.

`server/src/controllers/catalog.ts::publicError()` returns `{data:null,error:{status,name,message,details:{}}}` with generic 404 and 503. Reuse it. Malformed path values outside the native UID regex or over 255 chars return 400. Valid but unknown, draft-only, unpublished, deleted or ineligible values return one generic 404. DB/lock/projection failures return existing generic 503. Existing category detail and Brand detail reject query params with 400; Collection detail accepts only standard `limit`/`offset` and returns 400 for unsupported values. New routes use those same rules.

Slug request key uses Brand's case/whitespace normalization. The path pattern itself rejects whitespace; case variants resolve to same owner and the response's exact current `data.category.slug` for Category, `data.slug` for Collection and Brand is the canonical target. Resolve history key and current published DTO within the same shared read transaction, preventing a lookup from observing an old ownership mapping and a separate newer/older public state.

## Validation and support boundaries

The plan's Owner-run scenarios are in [quickstart.md](quickstart.md). They distinguish Codex isolated unit/source verification from Owner-run schema sync, retained-data upgrade, concurrency, and runtime acceptance. A representative data proof must compare logical and physical D&P states, relations, attributes/media, content, status, Brand slugs, and settings; a successful schema sync or count alone is insufficient.

Known support limitation is stated, not inferred away: schema sync has no Commerce advisory lock, so the first upgrade startup must be serialized externally. If Architect/Owner require simultaneous feature-version startup or rolling old/new writers, this plan is not compatible without a separate approved pre-schema coordination mechanism.
