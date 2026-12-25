# Implementation Plan: SEO-friendly Product URLs

**Branch**: `feature/010-seo-product-urls` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Add an optional native Product UID slug targeting `name`, then extend Feature 009's existing type-scoped slug ownership, guarded catalog mutation, and public read projection to Product. Add `GET /products/by-slug/{slug}` and include the current `slug` additively in every public Product DTO. Keep the existing reservation model and transaction boundary. Add a Product-only retained-catalog backfill under a new marker because `catalog-slug-backfill-v1` already short-circuits on Feature 009 installations.

## Technical Context

**Language/Version**: TypeScript 5.9.3; exact Node.js `.nvmrc` version 22.23.4; `package.json` supports `>=22 <23`.

**Primary Dependencies**: Strapi 5.67.0, `@strapi/content-manager` UID service, existing Commerce plugin services; no dependency changes.

**Storage**: PostgreSQL is the initial validation platform. Strapi owns schema synchronization; one existing private `commerce_slug_reservations` model/table stores normalized published slug ownership.

**Testing**: Existing isolated `node:test` suite in `tests/unit`; Owner-run integration, retained-data upgrade, and runtime acceptance through Feature 007 guarded operations after Architect static approval. PLAN runs no tests.

**Target Platform**: Strapi 5 plugin, PostgreSQL, host Content Manager and Document Service.

**Project Type**: Headless Commerce plugin.

**Performance Goals**: No new latency target is approved. Slug lookup stays inside the existing public catalog read transaction and reuses the established Product projection and eligibility work.

**Constraints**: Preserve Product lifecycle and Product/Variant eligibility; Product slug namespace is global across categories and distinct from other entity-type namespaces; current and historical published slugs share permanent Product ownership; all public Product DTO changes are additive; no HTTP 301 in Commerce; no Category, Collection, Brand, ABS, or broader commercial changes.

**Scale/Scope**: One additional scalar UID per Product physical draft/published row, one reservation key per normalized published Product slug, one public detail route, and additive Product DTO field.

## Constitution Check

### Before research

- Universal Commerce: PASS. Product slug is Commerce-owned and independent of ABS, category, storefront, or frontend technology.
- Native Strapi architecture: PASS. Use Strapi UID, Document Service middleware, Content Manager UID service, registered database model, and Strapi schema lifecycle already used by the plugin.
- Headless first: PASS. The public route is read-only and documents the current canonical slug; the consuming frontend owns HTTP 301.
- Commercial integrity: PASS. No price, currency, inventory, SKU, or order behavior changes; mutation, publication, and reservation writes remain in the existing transaction boundary.
- Simplicity and compatibility: PASS. Reuse the current ledger, normalizer, lock, mutation middleware, and public projection; no second table, service, migration engine, or API framework.
- Validation boundary: PASS. This plan separates Codex isolated unit/source checks from Owner integration, data migration, and runtime checks. PLAN does not execute checks.

### After design

All gates remain PASS. One new versioned Product backfill marker is necessary to distinguish a completed Feature 009 backfill from Product completion. It reuses the existing Core Store marker mechanism and shared backfill helpers; it does not add a new migration engine or re-run completed Category, Collection, or Brand backfill work.

## Architecture Decision

Extend the existing type-scoped slug system with the `product` entity type. Keep the `(entityType, slugKey)` unique index, `normalizeCatalogSlug`, `allocateSlugCandidates`, and `reserveCatalogSlug`; adding Product requires no table or index change. The existing Document Service middleware already wraps Product create, update, publish, unpublish, discard, clone, and delete in the exclusive catalog transaction. Making Product a supported slug type applies existing preflight and publication reservation behavior within that same boundary.

The public by-slug route resolves a reservation owner under `withReadLock`, then reuses the existing `projectProduct` result. That projection already filters ineligible Products and requires an eligible published Variant. Return the current exact `data.slug` for current and historical keys. Add the field to the shared Product DTO used by direct and nested public Product results; the outer Category, Collection, and Brand DTOs remain unchanged.

For retained catalogs, preserve Feature 009 marker `catalog-slug-backfill-v1`. Add a separate Product-only marker, `catalog-product-slug-backfill-v1`, and call the Product pass after the existing pass during plugin bootstrap. A database with the old marker set therefore still processes Products exactly once. A database without the old marker runs the existing Feature 009 backfill and then the Product pass. Product slug writes, Product reservations, and the Product marker commit or roll back together. The pass reads all physical Product draft/published rows, preserves existing nonblank slugs, allocates missing values deterministically, reserves only current published Product values, and updates only the physical Product slug column.

## API Contract

- Base remains `/api/commerce/catalog`.
- Add `GET /products/by-slug/{slug}` before the existing variable Product documentId route in route registration.
- Current and historical Product slug values resolve to the same eligible Product DTO as documentId detail. `data.slug` is the current exact canonical value; Commerce does not issue redirects.
- Add required `slug` to the Product DTO for direct Product list/detail and all existing public projections that return Products, including category, collection, and brand Product results. Existing Product fields and nested Category/Brand shapes stay as currently contracted.
- Slugs use the Feature 009 validity and equivalence rules: 1–255 characters; published path syntax `^[A-Za-z0-9._~-]{1,255}$`; normalized equality uses the existing NFKC/trim/lowercase normalizer. Product uniqueness is global across Product owners, independent of category; the same logical document's versions are exempt.
- The slug detail route accepts no query parameters. Malformed path values return the established generic 400; unknown, draft-only, unpublished, deleted, or publicly ineligible Products return the generic 404; catalog read/transaction failures return the generic 503.
- The OpenAPI artifact defines the additive Product DTO, the existing `/products` and `/products/{documentId}` responses with that DTO, and the new by-slug response. It does not redefine outer Category, Collection, or Brand DTOs. During IMPLEMENT, synchronize the effective existing closed Product schemas in Feature 001 (`Product`), Feature 008 (`ProductWithBrand`), and Feature 009 (`ProductWithCatalogSlug`) with the additive required Product `slug` and the already-established nested Category slug contract. Inspect all other Product-returning contract references (including Feature 003 collection results) and synchronize any closed Product schema that would reject the actual additive DTO. Preserve existing non-slug fields, media constraints, routes, pagination and eligibility; do not relax `additionalProperties: false` to hide incompatibility.

## Migration and Compatibility Plan

### Schema and data impact

1. Add optional `Product.slug` as native UID targeting `name`, max length 255. Optionality preserves incomplete Product draft saves. Keep existing UIDs and all other schema attributes unchanged. Strapi schema sync adds the Product scalar column; the existing reservation model/table/index are reused unchanged.
2. Keep the existing Feature 009 backfill and `catalog-slug-backfill-v1` behavior intact. After it returns, run a Product-only backfill under Core Store key `catalog-product-slug-backfill-v1`.
3. Under `withCatalogTransaction(..., 'exclusive', ...)`, skip if the Product marker is already true. Otherwise read physical Product draft and published rows (and locale when present), existing Product slug values, and the shared reservations. Generate candidates only for missing/blank Product slugs with usable names using the existing Content Manager UID service. Preserve every existing nonblank slug. Allocate numeric suffixes deterministically using Feature 009's collision ordering; draft and published rows for the same documentId may share a value. Conflicting already-present values owned by different Product documentIds fail without rewriting them.
4. Update only the resolved physical Product slug column by physical row id. Do not route the backfill through publish/unpublish or mutate timestamps, Product/Variant rows, relations, media, SKU, price, stock, status, or other fields. Leave incomplete drafts without a usable name slugless.
5. In the same Product transaction, reserve normalized slugs from current published Product rows only, then set the Product marker. Draft values create no permanent history. Any error rolls back all Product slug writes, Product reservations, and the Product marker. Retry the same code revision after the failure cause is resolved; after the marker is true, the Product pass is a no-op.

### Supported source states and operating compatibility

- Clean installation: Strapi schema sync creates the Product slug column and existing reservation model/table; the legacy Feature 009 pass and Product pass complete with no Product rows, then each marker records its own completion.
- Feature 009-upgraded database: `catalog-slug-backfill-v1` is already true and existing Category/Collection/Brand reservations exist. The old pass is a no-op; the Product-only marker runs against Product rows and preserves every existing reservation.
- Upgrade from an earlier supported Commerce state with no Feature 009 marker: the existing Feature 009 pass first completes its own scope; Product pass then runs independently. No prior marker is rewritten or treated as Product evidence.
- Before startup, stop old Commerce writers and run one new-version instance as the schema-sync/backfill leader. Admit replicas only after bootstrap succeeds. Do not run old and new writers concurrently. Strapi schema sync occurs before plugin bootstrap and is not protected by the Commerce advisory lock, so the existing Feature 009 single-leader restriction remains.
- If Product bootstrap fails after schema sync, schema expansion may remain while the Product transaction rolls back. Retry with the same new version after inspecting the actual state. Do not blindly retry an unknown partial state or downgrade to old code after schema expansion/product data writes; old code has no Product slug reservation semantics.

### Engineering Standards

Applicable approved revision: local `../engineering-standards` checkout commit `8b8cbe276f3a5846e56a1f9fd0d04eff2bf0cff6`, version 1.0.0 (2026-12-22). Apply `database-migrations.md`, `release-management.md`, and `deployment.md`. Retain Strapi as the single schema owner under the framework-lifecycle exception already used by Feature 009. The Product-specific Core Store marker is distinct, versioned per database, and written atomically with its data transform; it prevents the existing v1 marker from falsely certifying Product completion. Owner-run retained-data proof is required. The exact revision is recorded in [journal.md](journal.md).

## Evidence Plan

### Codex during IMPLEMENT — isolated unit and source checks only

- Reuse existing slug reservation and mutation tests; add Product-specific cases only where current tests do not prove Product type mapping, Product owner scope, same-document D&P exemption, generated UID, stable rename, manual collision rejection, and clone ownership.
- Add Product publication tests for draft-only non-reservation, old/new permanent reservation on successful explicit Product publication, transaction rollback if Product reservation fails, unpublish/delete 404 semantics, and same-owner historical slug reuse. Include Product's existing explicit publication and Product/Variant lifecycle boundary.
- Add backfill unit cases for Feature 009 marker already true with Product marker absent; Product-only work without changing Category/Collection/Brand rows/reservations; clean/no-marker ordering; deterministic Product suffixes and same-document versions; incomplete drafts; published-only Product reservation; atomic rollback/retry; and Product marker idempotence.
- Add public projection/controller/route contract cases for current and historical Product slug resolution to the same canonical DTO, exact `data.slug`, Product/Variant eligibility and generic 400/404/503 behavior. Verify existing documentId and list DTOs are additive and route schema matches OpenAPI, including all nested Product-returning routes and synchronized closed schemas.
- Permitted commands at IMPLEMENT: `npm run unit:compile`, targeted `node --test` for affected isolated unit files, and `npm run typecheck`. Inspect exact commands before use. Do not run aggregate suites that invoke integration/runtime behavior.

### Owner after Architect static approval

- Use Feature 007 isolated guarded DEV/VALIDATE environments only. Record full source SHA, environment/config identity, guarded command and output.
- Test clean install and retained-catalog upgrade from Feature 009 with v1 marker true and Product marker absent. Capture before/after physical Product draft/published row ids, documentId, locale, names, slug, attributes/content, publishedAt, relations, media, and non-slug values; capture linked Variant documentIds, SKU, price, currency, stock, relations, publication states, media, and existing Category/Collection/Brand reservation state.
- Include duplicate generated candidates, a preexisting `-N` candidate, same-document draft/published versions, a different-owner collision, and an incomplete-name draft. Confirm existing nonblank slugs are not changed; initial reservations include only current published Product slugs; old Feature 009 reservations are unchanged; no Product values are reserved for drafts.
- Force a Product backfill failure after at least one candidate update/reservation attempt; verify Product rows/reservations/marker rollback, retry the same revision, then verify the next successful bootstrap is a no-op. Confirm v1 remains true throughout the Product retry and that completed Category/Collection/Brand values are untouched.
- Exercise Product create/edit/rename/clone, explicit publish, draft slug change, unpublish, republish, delete, and reservation collision through supported Content Manager/Document Service paths. Verify successful Product publication respects existing required Product/Variant rules and reservation is atomic.
- Compare documentId list/detail, current-slug, and historical-slug responses. Verify the same exact Product DTO with current `data.slug`; current and history unavailable while Product is unpublished, deleted, or not publicly eligible; republish/re-established Variant eligibility restores lookup; malformed 400 and generic 404/503 match contract. Verify frontend can issue one direct 301 by comparing requested path slug to `data.slug`; Commerce itself issues none.
- No integration, migration, Docker, Strapi, database, E2E, or runtime checks are run by Codex. The Owner runs those only after Architect static approval and passing required unit/source checks for the exact revision.

## Project Structure

### Feature documentation

```text
specs/010-seo-product-urls/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/openapi.yaml
├── checklists/requirements.md
└── journal.md
```

### Expected implementation touchpoints (for later authorized stages)

```text
server/src/content-types/product/schema.ts
server/src/services/catalog-slug-reservation.ts
server/src/services/catalog-slug-backfill.ts
server/src/services/catalog-mutation.ts
server/src/services/public-catalog.ts
server/src/controllers/catalog.ts
server/src/routes/catalog.ts
server/src/index.ts
tests/unit/catalog-slug-reservation.test.ts
tests/unit/catalog-slug-backfill.test.ts
tests/unit/catalog-slug-mutation.test.ts
tests/unit/public-catalog.test.ts
specs/010-seo-product-urls/contracts/openapi.yaml
specs/001-commerce-catalog/contracts/openapi.yaml
specs/008-commerce-brands/contracts/openapi.yaml
specs/009-seo-catalog-urls/contracts/openapi.yaml
```

No source or test files are changed in PLAN. `tasks.md` belongs to the later, not-yet-authorized TASKS stage.

## Complexity Tracking

No Constitution exception. The only added migration state is one Product-specific marker. Reusing the existing marker unchanged would skip Product work on every Feature 009-upgraded database; reusing it as a new meaning would erase migration history. A new private table or second migration engine adds no needed guarantee because the existing ledger has a type-scoped unique key and Strapi/Core Store already provides the approved version marker mechanism.

## FR/SC Traceability

| Approved contract | Plan coverage |
|---|---|
| FR-001–FR-003; SC-001–SC-002 | Product UID targeting `name`, guarded automatic generation, explicit edit, stable rename; data model and Product mutation unit/Owner cases. |
| FR-004; SC-007 | Product-wide normalized ownership, draft/published owner exemptions, deterministic suffix allocation; shared ledger/index and reservation unit cases. |
| FR-005–FR-009; SC-003, SC-006 | Current/history lookup, exact canonical DTO, existing Product/Variant eligibility, generic unavailable/errors and frontend 301 boundary; OpenAPI plus public projection and Owner API cases. |
| FR-010, FR-012; SC-004 | Stable documentId and additive Product DTO; existing Product read paths and contracts retained. |
| FR-011; SC-005 | Product-only versioned backfill, physical-row slug-only writes, existing reservations preserved, transactional retry; data model and retained-data Owner proof. |
| FR-013 | Commerce-only scope; no ABS change and no changes to outer Category, Collection, or Brand DTOs. |
