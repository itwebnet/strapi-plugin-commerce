# Feature 009 Research

**Date**: 2026-12-25
**Source baseline**: `a689cad880518be3a0dda1500ac6dc1689de72f2`
**Strapi**: exact installed and lockfile version 5.67.0
**Engineering Standards**: version 1.0.0, commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`

## Current Commerce state (observed)

- `server/src/content-types/brand/schema.ts` already declares `slug` as native Strapi `uid`, `targetField: name`, maximum length 255. Category and Collection schemas currently have no slug field.
- Category, Collection, and Brand use Draft & Publish. Category and Collection schemas are `server/src/content-types/category/schema.ts` and `collection/schema.ts`.
- Existing Brand uniqueness validation is in `server/src/services/catalog-mutation.ts`. It compares normalized slugs across draft and published rows belonging to different logical documents and exempts versions sharing the same `documentId`. Preserve these rules and the user-approved Brand contract.
- `server/src/services/catalog-transaction.ts` supplies a transaction-scoped PostgreSQL advisory lock, shared for reads and exclusive for guarded writes, with READ COMMITTED and savepoint handling. `catalog-mutation.ts` wraps the catalog mutation paths; `public-catalog.ts` uses a shared read lock.
- Existing public routes and documentId behavior are in `server/src/routes/catalog.ts` and `server/src/controllers/catalog.ts`. Category and Collection DTO projection omit slug; Brand DTO already returns it in `server/src/services/public-catalog.ts`.
- Existing OpenAPI artifacts are under Feature 001, 003 and 008. There is no Commerce-owned slug history store or slug lookup route.
- The plugin entry point `server/src/index.ts` exports register/controllers/routes/contentTypes and currently has no bootstrap handler. `services/strapi-host/config/database.js` has database connection/pool configuration only. No project migration mechanism or migration files were found in plugin source. `package.json` packages `dist`, README, and LICENSE, so host-root migration files would not automatically travel with the plugin package.
- No application code was changed and no tests, builds, database operations, migrations, Strapi runtime, or Docker commands were run for this plan.

## Strapi 5.67.0 findings (exact installed package source)

### Native UID

- Content Manager UID generation uses the UID `targetField` and Strapi slugification; its field is editable. It fills an absent UID and does not automatically replace an established UID when the target name changes. The relevant installed implementation is `node_modules/@strapi/content-manager/dist/server/services/uid.js` and admin input `node_modules/@strapi/content-manager/dist/admin/pages/EditView/components/FormInputs/UID.js`.
- The availability helper checks Document Service with status `draft`, uses starts-with matching, and suggests numeric suffixes. It is an admin assistance path, not a database uniqueness guarantee across published rows or concurrent writers. The source itself notes publish collision risk. Existing Commerce guard plus DB-enforced reservation uniqueness remain necessary.
- Programmatic writes do not necessarily pass through the Content Manager field-generation endpoint. The implementation must preserve native UID as the declared/admin mechanism and prove equivalent missing-value handling at all supported write boundaries.

### Draft & Publish and transaction boundaries

- Document Service exposes stable `documentId` for a logical document and physical version rows for draft/published states. Publish can create/update published rows; unpublish removes the published physical version while keeping draft; delete removes the document's physical versions. Relations are resolved against status-specific rows. Consequently, slug history cannot be stored only on a Draft & Publish catalog object if it must survive unpublish and final delete.
- Strapi's `Strapi.js` boot flow calls `db.schema.sync()` before plugin bootstrap; it initializes routing before invoking plugin bootstrap, but does not listen until load/bootstrap completes. A bootstrap handler is an available potential post-schema point for idempotent data backfill. Exact compatibility with this plugin's module lifecycle must be confirmed before implementation.
- Strapi database custom migrations run before schema sync, execute in transactions, and are documented as experimental with no down migrations. Thus a custom pre-sync migration cannot casually write newly declared UID columns or a table whose schema has not yet been synchronized. Official docs: [Strapi database migrations](https://docs.strapi.io/cms/database-migrations), [Document Service API](https://docs.strapi.io/cms/api/document-service), [UID field](https://docs.strapi.io/cms/features/content-type-builder).
- Strapi 5 database model metadata supports named indexes with columns and `type: unique` (`node_modules/@strapi/database/dist/schema/types.d.ts`, model metadata `indexes?: Index[]`). A composite unique reservation key is compatible with this native schema metadata; exact generated metadata for the chosen content type must be reviewed.

## Standards and existing proof

- The approved database migration standard requires migration impact to distinguish schema, data and seed/reference changes; define source states, order, compatibility, preservation, failure/recovery and validation evidence. It does not automatically select a general migration tool for Strapi.
- The standard allows a coordinated framework-owned schema lifecycle only when it has one schema owner and equivalent observable guarantees. Here, Strapi schema sync is the schema owner; proposed Commerce bootstrap is only an idempotent post-sync data backfill.
- Feature 002 supplies a useful retained-upgrade proof shape: compare exact schema and business data, logical D&P state, and preserved relations before/after. Feature 005/008 are relevant prior catalog work; Feature 008's brand contract and implementation must be preserved. Feature 003 provides the relevant stable documentId/physical relation context. No unrelated feature history is included.

## Options evaluated

| Concern | Option | Evidence and tradeoff | Plan disposition |
|---|---|---|---|
| Historical storage | Add history to each catalog entity | Simpler read model but rows/relations can disappear on unpublish/delete; cannot meet indefinite post-delete ownership without a separate durable store. | Reject as insufficient alone. |
| Historical storage | Separate private reservation/ownership records | One record per `(entityType, slug)` directly stores owner `documentId`; survives entity deletion, naturally prevents cross-object reuse with unique index, supports direct resolution. Adds one table and transactional write. | Recommended minimum. |
| History mapping | Slug-to-slug redirect chains | Each change requires rewriting/compacting paths and creates chain/cycle failure modes. | Reject; direct owner mapping is simpler. |
| Backfill | Strapi custom database migration before sync | Native framework mechanism, but runs before new schema sync; plugin distribution also lacks an existing host migration mechanism. Could use raw DDL, increasing coupling and schema ownership risk. | Keep as alternative only if bootstrap cannot satisfy topology/standards. |
| Backfill | Plugin bootstrap after schema sync | Can see the newly synchronized fields/table, finish before listen, and retry idempotently on startup. Must validate multi-instance startup and D&P physical-row writes; a failed migration blocks startup. | Recommended for review; not yet approved. |
| Uniqueness | UID Content Manager check alone | Draft-scoped advisory check; cannot ensure races or published reservations. | Reject as incomplete. |
| Uniqueness | Existing exclusive catalog lock + unique database key | Reuses current writer serialization and gives persistent enforcement even if a path bypasses the lock. Requires all mutations to participate and correct D&P owner exemptions. | Recommended. |

## Recommended API resolution shape

Add separate category, collection, and brand slug lookup operations under existing `/catalog` scope. The proposed paths and DTO schemas are in [contracts/openapi.yaml](contracts/openapi.yaml). Lookup returns the established single-item `{data}` envelope with the current public DTO. For a historical request, the frontend compares the path slug with response `data.slug` and can issue one 301 to the canonical current address. This avoids an extra response marker. A lookup never returns a draft or an unavailable/deleted owner. Existing documentId routes stay unchanged. The route shapes are proposed contract choices for Architect review.

## Material unresolved implementation checks

1. Whether Strapi plugin lifecycle APIs and deployment topology permit this one-shot/idempotent post-sync backfill when multiple application instances start together.
2. The exact low-level persistence path for filling both physical D&P versions without triggering publish/unpublish or relation changes.
3. Whether existing slug normalization semantics can be preserved uniformly without silently changing old Brand values.
4. Exact Content Manager and programmatic mutation guard coverage for update, publish, unpublish, delete, discard, clone and backfill.
5. Whether the current catalog advisory lock and reservation unique constraint produce the required error behavior under concurrency.
6. Whether route response includes enough data for frontend direct 301 while preserving existing DTO stability and permissions.
