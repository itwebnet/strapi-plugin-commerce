# Implementation Plan: SEO-friendly Catalog URLs

**Branch**: `feature/009-seo-catalog-urls` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Add native Strapi UID fields to Category and Collection and retain Brand's existing native UID. Add a private Strapi database model for permanent slug ownership, directly mapping `(entityType, normalizedSlugKey)` to `ownerDocumentId`. Register that model before Strapi's database initialization so Strapi schema sync owns its table and composite unique index. Backfill physical draft and published rows after schema sync in plugin bootstrap, using a targeted Knex update inside the backfill transaction, touching only the UID column. Record backfill version completion through Strapi Core Store in the same transaction.

Route all public slug lookup through the existing public-catalog read lock and projection. A current or historical normalized slug resolves to the owner document's current published DTO. The consuming frontend compares the request slug with `data.category.slug` for Category, `data.slug` for Collection and Brand and performs one HTTP 301 when they differ.

## Technical Context

**Language/Version**: TypeScript; Node.js 22.23.4 (`.nvmrc`), npm 10.9.9.
**Primary Dependencies**: Strapi 5.67.0; Commerce Document Service middleware, PostgreSQL transaction helper, and existing public DTO projection.
**Storage**: PostgreSQL; Strapi schema-managed Commerce tables plus one non-content-type internal database model table.
**Testing**: Codex may prepare and execute isolated unit tests and non-runtime source checks during IMPLEMENT. Codex does not execute integration, upgrade, database, Docker, Strapi, or runtime acceptance checks. Owner executes those after Architect static review and required unit/source checks.
**Target Platform**: Strapi 5 plugin, PostgreSQL (the project's initial and only validated target).
**Project Type**: Strapi plugin with admin-managed catalog and public REST API.
**Performance Goals**: No new numeric SLA. Slug lookup performs one indexed reservation lookup and reuses the established public projection under one shared catalog lock.
**Constraints**: Preserve native UID editing, Brand normalization, documentId APIs, publication and visibility rules, and permanent ownership after deletion. No dependency or platform updates. Deployment must serialize the schema-sync/backfill startup described below.
**Scale/Scope**: Category, Collection, Brand only; no Product slugs or general redirect system.

Baselines and standards:

- Source/code baseline: `a689cad880518be3a0dda1500ac6dc1689de72f2`.
- Approved SPECIFY/CLARIFY artifact baseline: `ea82144b9a62fbe6c412808e0aa5de420580bf16`.
- PLAN correction baseline: `dfc320c1580acba8c36c7e7139493f201e244303`.
- `itwebnet/engineering-standards` README and `database-migrations.md`: version 1.0.0, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`.
- Exact Strapi lockfile and installed package source: 5.67.0.

### Constitution Check

- **Pass** — native Strapi TypeScript and database-model registry; no new migration framework or dependency.
- **Pass** — plugin remains independently deployable and ABS-independent.
- **Pass** — additive public DTOs and endpoints; existing documentId and visibility behavior remains.
- **Pass with explicit deployment condition** — Strapi schema sync is transactional but is not protected by Commerce's advisory lock. Deploy the first Feature 009 startup as a single migration leader, with all old Commerce writers stopped; start replicas only after schema sync and bootstrap backfill succeed. Concurrent migration-start instances and mixed old/new writers are unsupported.
- **Pass** — data, relations, physical row IDs, publication status, and existing Brand slugs are preserved by targeted scalar-column writes, not document republish/recreation.
- **Pass** — Codex prepares/executions remain within unit/source boundary; Owner owns database and runtime proof after static review.

### Project Structure

```text
specs/009-seo-catalog-urls/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/openapi.yaml

server/src/
├── register.ts                         # register internal reservation model before db.init
├── content-types/{category,collection,brand}/schema.ts
├── services/catalog-mutation.ts        # guarded UID validation/reservation writes
├── services/catalog-transaction.ts     # shared/exclusive advisory lock + savepoint
├── services/public-catalog.ts          # one-lock slug resolution + existing projections
├── controllers/catalog.ts
└── routes/catalog.ts
```

**Structure Decision**: Register the reservation table as a Strapi database `Model` through `strapi.get('models').add(...)` in plugin register. It is not a content type, so it has no generated Content API CRUD routes and is not listed as an editable Content Manager collection. Extend only the existing catalog write/read paths.

## Resolved Design Decisions

### UID field, generation, and uniqueness

- Declare `slug` as native Strapi `uid`, `targetField: 'name'`, maxLength 255, on Category and Collection. Leave it optional so an incomplete draft without a name can exist. Retain Brand's current declaration.
- In the existing Document Service middleware, when create/clone/update has no caller-supplied or existing slug and a nonblank name, use the installed Content Manager UID service `generateUIDField` to produce the native UID candidate. Strapi 5.67.0's UID field UI skips default generation when the field is not required; keeping the field optional is necessary for incomplete drafts, so this guarded save path also ensures automatic slug generation for admin and programmatic Document Service writes. A draft with no name remains slugless; no model-name fallback is fabricated. Existing nonblank slug values are never regenerated on rename.
- A generated candidate is then checked by Commerce against every draft and published physical version of all three types plus every reservation. If the generated candidate collides, allocate the next unused numeric suffix (`-1`, `-2`, ...) under the exclusive lock. A manually supplied collision is rejected, not silently rewritten. Same-document draft/published versions are exempt; every different documentId conflicts. Brand's name validation remains unchanged; its slug comparison continues to use `normalizeBrandValue`.
- The UID's published-value format is Strapi 5.67.0's default regex `^[A-Za-z0-9-_.~]*$`, plus the applicable nonblank publication rule. Draft values are allowed to be incomplete but supplied values still use the same Commerce slug format. Existing Brand values are not rewritten during upgrade.

### Permanent ownership model

Use one internal database model with fields `id`, `entityType`, `slugKey`, and `ownerDocumentId`. `slugKey` is `normalizeBrandValue(slug)` (NFKC, trim, lowercase, NFKC); the unique composite database index is `(entityType, slugKey)`. This is the same equivalence relation used by Feature 008 Brand uniqueness. Request lookup is case-insensitive under that key and returns the DTO's exact current published slug for canonicalization. There is one reservation per type/normalized slug equivalence class; case-only changes do not create duplicate history rows. No foreign key points to Category, Collection, or Brand, so deletion cannot cascade into history.

Draft values are not inserted. On successful publish, insert the new published key and retain any old published key. On unpublish, discardDraft, and delete, never remove keys. Reusing an owner's key is idempotent; another documentId cannot claim it. The DB unique index is the final reservation race guard. Draft and published values across non-reserved data are checked by the existing exclusive mutation boundary because a unique index directly over physical Draft & Publish rows cannot express the same-document exemption portably.

### Atomicity, supported writes, and bulk operations

The existing middleware is the single supported catalog write boundary. Add slug preflight before `next()` and reservation changes after it, all inside `withCatalogTransaction(..., 'exclusive', ...)`. Capture the previously published slug before publish; after `next()` returns, reserve old and new published keys in the same outer transaction. The unique constraint or any postcondition error rejects the middleware callback; Commerce's savepoint rolls back both the native document operation and ledger changes.

| Document Service action | Slug/reservation behavior |
|---|---|
| `create` | Support draft creation: auto-generate an absent slug from a nonblank name and validate it against all owners, but do not reserve it. Preserve `EXPLICIT_PUBLICATION_REQUIRED`: `create` with `status: 'published'` is rejected. |
| `update` | Validate the draft value against all versions and reservations. Draft-only change writes no reservation. `status: 'published'` remains rejected by the existing guard; publish is a separate action. |
| `publish` | Validate the saved draft; capture previous published slug; after native publish reserve previous and new values atomically. |
| `unpublish` | No ledger deletion; every old/current address then resolves to 404 because no published object is available. |
| `discardDraft` | No history for discarded draft-only values; keep all existing published reservations. |
| `clone` | Treat the new documentId as a different owner. Validate the resulting copied/provided slug; reject collision through the same guard. A unique caller-supplied slug can be used. |
| `delete` | Do not delete reservation rows. Existing Brand/product and Collection membership lifecycle work continues in the same boundary. |
| Content Manager bulk publish/unpublish/delete | Strapi 5.67.0 document-manager methods call the corresponding Document Service action sequentially inside a transaction; each action traverses the same Commerce middleware and lock. No Document Service bulk write method bypasses it. |

Supported public Commerce routes are read-only. Supported admin and programmatic writes use Strapi Document Service. Direct low-level `strapi.db.query` writes by arbitrary application code are not supported public/admin write APIs and are outside the guard contract; Commerce's own writes to catalog entities continue through Document Service. The internal reservation model is not a content type and has no ordinary Content Manager or Content API write surface.

**Owner lifecycle resolution (2026-12-25)**: Preserve Commerce's existing explicit-publication lifecycle and `EXPLICIT_PUBLICATION_REQUIRED` guarantee. Supported creation is draft creation followed by an explicit Publish action; direct `create(status: 'published')` remains rejected. Draft creation validates/generates a slug but creates no permanent reservation. A successful explicit Publish reserves the published slug atomically in the existing publication transaction. This correction was required because the earlier create row contradicted the approved Commerce lifecycle; no publication mechanism is changed.

## Migration and Compatibility Plan

### Schema and data order

1. During plugin `register`, add the private reservation `Model` to `strapi.get('models')`; declare the two optional UID attributes in the existing content-type schemas. Strapi 5.67.0 builds database models after plugin registration. `db.schema.sync()` creates the UID columns and reservation table/index before plugin bootstrap.
2. In plugin `bootstrap`, acquire the existing exclusive catalog lock and one transaction. If the Core Store version marker is absent, inspect the raw physical rows for Category, Collection, and Brand, including both `publishedAt IS NULL` and `IS NOT NULL` rows and every locale. Do not use Document Service publish/unpublish to backfill.
3. For each missing Category/Collection slug with a nonblank name, use the native Content Manager UID generation service. Keep existing slug values untouched. Sort candidates deterministically by entity type, generated normalized base, documentId, locale, draft/published state, then physical row id. Preload all existing slug keys and published reservations before allocation so a generated `-N` never displaces a later existing value. Allocate the first available suffix against other documentIds; same-document versions may share a value. A draft without a usable name gets no fabricated slug and no reservation. A published row without a usable name and missing slug remains unchanged/ineligible under the existing public projection; it is not assigned an invented history value.
4. Persist only the scalar slug column on the exact physical row id with the `trx` already held by `withCatalogTransaction`: update the metadata-resolved table/column using `trx(tableName).where({ [idColumn]: physicalId }).update({ [slugColumn]: slug })`. This bypasses Document Service publication and does not touch `updatedAt`, documentId, locale, publishedAt, component/media data or relation tables. Reserve only the actual nonblank slug from currently published rows. Brand rows are read for initial reservations but their slug fields are never updated.
5. Insert reservations and atomically set a versioned Core Store marker (`type: 'plugin', name: 'commerce', key: 'catalog-slug-backfill-v1'`) in the same DB transaction. A marker is written only after all row updates/reservations succeed. If any step fails, the transaction rolls back every backfill write and marker; Strapi does not finish bootstrap/listen. Retry on the next serialized startup sees schema already expanded and safely reruns the idempotent backfill. Future data transformations use a new marker key/version, not mutation of the completed version.

### Schema sync locking and deployment compatibility

Exact source evidence: `Strapi.bootstrap()` calls `db.schema.sync()` before plugin bootstrap (`node_modules/@strapi/core/dist/Strapi.js`); `@strapi/database` schema update uses its own `db.connection.transaction` in `schema/builder.js`. Neither call uses Commerce's `(1668246893, 1)` advisory lock. `withCatalogTransaction` acquires that lock only when its plugin mutation/read path runs, after schema sync. PostgreSQL DDL transactionality makes one schema diff atomic, but the inspected code does not establish a cross-process lock around diff calculation/application. Thus simultaneous app startup is not proven safe and is explicitly unsupported during the upgrade.

Operational compatibility is expand-only and serialized: stop all old Commerce processes/writers; start exactly one new-version instance to run schema sync plus backfill; admit new-version replicas only after it has completed bootstrap. Do not run old and new application writers concurrently because old code cannot reserve slugs. If new startup fails after schema sync but before bootstrap commit, retry with the same new version after resolving the cause; schema additions are retained and backfill is retried. Do not roll back to the old version after new schema sync or slug writes: Strapi's stored schema metadata and the old code's lack of slug history semantics make downgrade/mixed-version operation unsupported. No changes use `forceMigration`, drop existing fields, or recreate catalog rows.

### Engineering Standards application

This retains Strapi as the single schema owner (registered model plus content-type schema are consumed by Strapi schema sync); it does not introduce Flyway alongside Strapi for the same tables. Commerce data migration is a single deterministic, transactional, version-marked backfill. The Core Store marker and stored slug/reservation state provide per-database evidence that this backfill version committed. The source state, exact ordering, compatibility restrictions, preservation guarantees, fail/retry behavior, and Owner-run retained-data proof are defined here, consistent with `database-migrations.md` 1.0.0's coordinated framework-lifecycle exception. If the Architect does not accept Core Store marker plus state inspection as sufficient history, stop before TASKS and request a migration-history decision; do not silently introduce a new engine.

## Public API Contract Decisions

- Base URL remains `/api/commerce/catalog`. New routes: `GET /categories/by-slug/{slug}`, `GET /collections/by-slug/{slug}`, and `GET /brands/by-slug/{slug}`. Add them before the variable documentId routes in `server/src/routes/catalog.ts`.
- A valid path slug follows Strapi UID's published regex and 1–255 characters. A malformed slug returns the established 400 `BadRequestError`; a valid but unknown, draft-only, unpublished, deleted, unavailable, or invisible owner returns the existing generic 404 body; infrastructure/transaction failure returns existing 503 `ServiceUnavailableError`. Lookup key uses `normalizeBrandValue`, so letter case resolves and the returned `data.category.slug` for Category, `data.slug` for Collection and Brand provides canonical case. Leading/trailing whitespace is not accepted in path syntax; it remains normalized for uniqueness compatibility.
- Reservation lookup and owner/public DTO projection occur within one call to `readPublicCatalog` and one `withReadLock` transaction. Do not call another lock-wrapped public read from inside it. Resolve owner first, then reuse the existing maps/branches and projection functions; unavailable owner is not distinguished from nonexistent owner.
- Exact public DTO changes: Category DTO adds required `slug` wherever projected (Category list, Category Detail's `data.category` and `children`, Category Tree node `category`, and nested Product `category`). Collection list item adds required `slug`; Collection Detail's `data` adds required `slug` while keeping `documentId`, `name`, and eligible paginated `products`, plus existing `meta`. Brand DTO stays unchanged. Product's other properties and optional Brand field remain unchanged.
- For a historical slug, the response is the same current public DTO as the existing documentId detail route. Its `data.category.slug` for Category, `data.slug` for Collection and Brand differs from the request path, so frontend can issue one direct 301. Commerce does not issue redirects.

## Validation Responsibilities

- **Codex during IMPLEMENT**: prepare/run isolated units and non-runtime source checks only. Check native UID generation entry, suffix allocator, normalization, owner exemptions, transaction failure rollback contract, public eligibility mapping, and route/API DTOs. No DB-dependent checks.
- **Owner after Architect static approval**: use isolated Feature 007 guarded operations. Test clean install and retained-data upgrade with data snapshots for documentId, physical draft/published existence, locales, names, current slugs, relations, media, content, status, settings and Brand slugs. Include blank-name draft, duplicate names, suffix collisions, successful retry after injected transaction failure, marker behavior, and idempotent second startup. Run each mutation and bulk action, concurrency, slug lookup, 301 consumer comparison, generic 400/404/503, draft isolation, unpublish/republish and permanent delete.
- Require serial startup proof: confirm the deployment stops old writers and starts one migration leader before replicas. This is a declared operational precondition, not a guarantee of the plugin advisory lock around Strapi schema sync.
- Reuse Feature 002 retained-upgrade evidence shape and Feature 007 isolation rules. Do not close prior open checks.

## FR/SC Traceability

| Approved contract | Plan coverage |
|---|---|
| FR-001–FR-002; SC-001–SC-002 | Native UID field/generation and rename behavior; [data-model.md](data-model.md) state transitions; quickstart CRUD scenarios. |
| FR-003, FR-003a, FR-009; SC-003, SC-007 | Shared normalizer, physical-version scan, same-document exemption, draft-only behavior, and per-type reservation index; quickstart uniqueness and lifecycle checks. |
| FR-004; SC-004, SC-011 | Schema/backfill order, deterministic suffix allocation, preservation contract, initial published-only reservations, and retry marker; quickstart retained-data upgrade. |
| FR-005, FR-006; SC-005 | Additive DTO and route contract, current/history resolution under one read transaction, existing eligibility and generic error behavior; [contracts/openapi.yaml](contracts/openapi.yaml). |
| FR-005a–FR-005d; SC-008–SC-009 | Atomic reserve-on-publish, direct owner mapping, same-owner reuse, permanent reservations, and rollback contract; data-model transitions and quickstart failure/publication checks. |
| FR-006a; SC-010 | Delete retains owner reservations and all unavailable keys return generic 404; data-model transitions and quickstart delete scenario. |
| FR-007–FR-008; SC-006 | documentId remains logical identity, relationships are untouched, and Commerce is ABS-independent; DTO/migration contract and quickstart relationship preservation. |

## Complexity Tracking

| Mechanism | Required guarantee | Simpler option and concrete gap |
|---|---|---|
| Internal model + composite unique index | Durable reservation after deletion and race-safe ownership of each normalized published slug. | Entity-only history is removed with a deleted entity. |
| Bootstrap backfill + Core Store version marker | New fields/table exist before data updates; retryable one-time data migration with persistent completion evidence. | Pre-sync user migration cannot safely assume newly registered model columns/table exist; no existing host migration runner is packaged with this plugin. |
| Existing exclusive catalog lock | Serializes supported slug writes and draft uniqueness checks with all current Commerce mutations. | UID Content Manager availability checks only drafts and do not enforce published/history races. |
