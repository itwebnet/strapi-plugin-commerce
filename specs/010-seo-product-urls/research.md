# Feature 010 Research — SEO-friendly Product URLs

## Scope and evidence baseline

- Feature implementation baseline: `0b45ef99620e8359229cbfcf1262da514c686662` (`feature/010-seo-product-urls`, local and origin matched at PLAN start).
- Approved requirements: Feature 010 `spec.md` at that SHA, including Owner CLARIFY decisions adopting Feature 009 uniqueness, history, and retained-catalog backfill policies for Product.
- Applicable Engineering Standards: `itwebnet/engineering-standards` commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`, version 1.0.0. Read README and migration, release, and deployment standards. Existing Strapi schema lifecycle exception and Feature 009's version-marker approach are retained; this plan adds an independent Product completion marker and Owner-run data proof.
- Runtime evidence: none generated at PLAN. Feature 009's documented unit/source/runtime evidence is precedent only; it is not proof for Product or this revision. Feature 009 release gate #4 remains open.

## Decision: extend the existing slug ownership mechanism

**Decision**: Add `product` to the existing slug entity type and UID map. Use the existing normalizer, availability checks, deterministic allocator, reservation model and unique `(entityType, slugKey)` index.

**Evidence**:

- `server/src/services/catalog-slug-reservation.ts` already owns the normalizer, suffix allocator, draft/published checks, native UID generation entry, owner exemption, permanent reservation check, and one type-scoped composite key.
- The reservation model has `entityType`, `slugKey`, and `ownerDocumentId`; it has no entity foreign key and no fixed enum constraint. Product requires no new table, column, index, or CRUD surface in this model.
- `server/src/services/catalog-mutation.ts::registerCatalogMutationBoundary` already encloses Product Document Service writes in `withCatalogTransaction(..., 'exclusive', ...)`. Generic slug preparation runs before create/update/clone; publish validates before native publication and reserves old/new values after `next()` inside the same transaction. Unpublish/delete do not remove reservations.
- `server/src/content-types/product/schema.ts` uses Draft & Publish, has a Product `name`, and currently has no slug. Its existing contract accepts incomplete drafts, making an optional UID the compatible field shape.

**Rationale**: Feature 009 already established the guarantees and shared serialization boundary required by the Owner-approved Product policy. Product is another ledger entity type; it does not need a parallel history mechanism. Existing Product publication/eligibility validation remains in the same middleware and is not replaced.

**Alternatives considered**:

- A Product-only history table and mutation service: rejected because the shared ledger/index and guarded mutation middleware provide the same type-scoped ownership, race prevention and rollback guarantees without a second source of truth.
- Direct slug lookup outside public catalog projection: rejected because it could expose a published Product that lacks an eligible published Variant or otherwise fails existing Product public rules.
- New migration engine/table: rejected for this feature because Strapi owns schema lifecycle in this plugin, Feature 009 already has accepted Strapi/Core Store version history, and the shared ledger is the existing state model. A separate Product marker supplies the missing version evidence.

## Decision: keep Product publication and public eligibility distinct

**Decision**: Reuse the generic publish reservation path, but return slug-resolved data only through the existing `projectProduct` eligibility calculation.

**Evidence**:

- Feature 001 Product lifecycle requires draft creation/edit and explicit authorized publication; direct published create/update is rejected.
- `server/src/services/public-catalog.ts::projectProduct` requires a valid published Product and category and at least one eligible published Variant. Product publication alone does not guarantee current public visibility.
- The `readPublicCatalog` callback already runs under one shared catalog read lock and constructs Product DTOs from published Product and Variant snapshots.

**Consequence**: Successful Product publication reserves its published slug even if there is not yet a publicly eligible Variant. Slug lookup returns the same generic 404 as documentId detail until the Product becomes eligible; if it later becomes ineligible through existing Product/Variant lifecycle, current and historical slugs return 404 while reservations remain. Restored eligibility makes those keys resolve again.

## Decision: use a Product-only backfill marker

**Decision**: Preserve `catalog-slug-backfill-v1`. Add a Product-only transactional pass under `catalog-product-slug-backfill-v1` after the existing Feature 009 pass.

**Evidence**:

- `server/src/services/catalog-slug-backfill.ts::backfillCatalogSlugs` returns immediately when Core Store marker `catalog-slug-backfill-v1` is true.
- Feature 009 upgraded databases have that marker set. Simply adding Product to the existing `catalogModels` list will not backfill Product on those databases.
- The function already has reusable physical-row selection, native UID generation, deterministic allocation, exact-column update, reservation insertion, exclusive transaction, and atomic marker patterns.
- `server/src/index.ts` is the plugin bootstrap entry and calls `backfillCatalogSlugs` after Strapi schema synchronization.
- In pinned Strapi 5.67.0, `@strapi/core/dist/services/core-store.js` implements `store.get/set` through `db.query('strapi::core-store')`; `@strapi/database/dist/query/query-builder.js::execute` attaches the active AsyncLocalStorage transaction. The existing `withCatalogTransaction` therefore supplies the transaction context for Product row updates, ledger writes, and Core Store marker reads/writes. This is static source evidence; Owner-run rollback validation remains required.

**Rationale**: A new Product-only marker means a completed Category/Collection/Brand migration is never reinterpreted as Product completion and those already completed rows are not rescanned/reprocessed on the normal Feature 009 → Feature 010 upgrade. Product row updates, Product reservations and this marker share one transaction. If the Product pass fails, Feature 009's prior marker/state remains committed and the Product pass can safely retry.

**Alternatives considered**:

- Bump the old marker and run the entire old catalogue pass again: rejected because it performs unnecessary work on established entity types and changes the meaning of the existing completion marker.
- Include Product in v1 without a new marker: rejected because an existing v1 marker causes the function to return before Product is visited.
- One new global v2 pass over all entities: rejected because Product can be completed independently and the Owner explicitly requires preserving existing reservations and avoiding needless reprocessing.

## Decision: define one Product slug API and one canonical DTO

**Decision**: Add `GET /api/commerce/catalog/products/by-slug/{slug}` and add required `slug` to the shared public Product DTO. Current and historical lookups return the existing eligible Product projection; `data.slug` is the exact current canonical value.

**Evidence**:

- `server/src/services/public-catalog.ts::projectProduct` is the shared source for Product list/detail, category/brand Product lists, and collection Product details.
- Existing detail routes use generic 400/404/503 response helpers in `server/src/controllers/catalog.ts`. Product detail rejects query parameters; slug detail will follow that rule.
- Feature 009 uses the same lookup shape: resolve reservation owner and then select the current published entity through existing projection inside one read lock.

**Rationale**: Adding slug once to the shared Product projection keeps the current canonical field consistent wherever the Product DTO appears and avoids route-specific serializers. Outer Category, Collection and Brand DTO fields are untouched.

**Alternatives considered**:

- Only add slug to the new slug-detail response: rejected because consumers need slugs from existing Product lists/detail to build links without a separate lookup and it would create inconsistent Product DTO shapes.
- Add a separate slug-only lookup response or redirect response: rejected because the existing Product detail projection already contains the full authorized public Product and canonical slug, and the frontend owns HTTP 301.
