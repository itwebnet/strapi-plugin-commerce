# Feature 010 Validation Guide — SEO-friendly Product URLs

This guide is for later authorized IMPLEMENT and Owner validation. No tests, schema synchronization, migration, Strapi, database, Docker, or runtime scenario is executed during PLAN.

## Codex during IMPLEMENT: permitted isolated evidence

Use the exact Node.js version in `.nvmrc` (`22.23.4`) and the project npm lock/tooling. From repository root run `nvm use` when NVM is available and verify `node -v` and `npm -v` before toolchain-dependent checks. Follow the [Feature 007 operations guide](../007-docker-compose-development-validation/quickstart.md) for any later Owner DEV/VALIDATE work. Inspect each command first and run only isolated unit or non-runtime source checks.

1. Product slug rules: exercise native name-derived UID selection, optional slugless incomplete drafts, manual edit retention, stable rename, normalized case-insensitive uniqueness across Product documentIds, same-document draft/published exemption, generated numeric suffixes, clone ownership, and collision rejection.
2. Product mutation lifecycle: exercise draft create/update without permanent reservation, explicit authorized Product publication reserving current and previous published slugs in the same transaction, failed reservation rolling back publication, unpublish/delete retaining keys, republish restoring resolution, and existing Product/Variant publication guards.
3. Backfill: exercise Product-only marker absent with Feature 009 v1 already true; prove Product-only changes do not modify Category/Collection/Brand rows or reservations. Exercise no-marker sequencing, pre-existing values, deterministic candidate allocation, same-document versions, blank-name drafts, current-published-only reservations, rollback/retry, and marker idempotence.
4. Public contract: exercise current and historical by-slug resolution through the existing Product projection, exact current `data.slug`, generic unavailable response for ineligible Product/Variant states, path validation, unsupported query, and additive Product slug in current list/detail DTOs.
5. Source evidence: route and OpenAPI agree; Product schema is native UID targeting `name`; no new ledger/table/index/CRUD route; Category, Collection, and Brand outer DTOs remain unchanged; old `catalog-slug-backfill-v1` marker is neither renamed nor reused as Product evidence.

At minimum, run `npm run unit:compile`, then targeted compiled tests such as `node --test tests/unit/dist/tests/unit/catalog-slug-reservation.test.js tests/unit/dist/tests/unit/catalog-slug-backfill.test.js tests/unit/dist/tests/unit/catalog-slug-mutation.test.js tests/unit/dist/tests/unit/public-catalog.test.js`, and `npm run typecheck`. Do not run `npm run test:unit` if it includes tests outside the permitted isolated subset; do not run `npm run acceptance:compile`, integration, or runtime commands. Record actual outputs against the exact delivered source SHA. Never mark Owner-run evidence complete based on these checks.

## Owner after Architect static approval: retained-data upgrade and runtime acceptance

Use Feature 007 guarded DEV/VALIDATE environments only. Record full source commit SHA, exact environment/config identity, guarded command/output, and before/after evidence. Stop old Commerce writers. Start one new-version process as schema-sync/backfill leader; admit replicas only after bootstrap succeeds. Do not attempt simultaneous migration-start processes, mixed old/new writers, or use legacy test-host data, ABS, or PROD.

### Retained-data backfill

Start from a representative Feature 009-upgraded state with `catalog-slug-backfill-v1 = true` and no `catalog-product-slug-backfill-v1`. Capture Product draft/published physical row id, documentId, locale, name, slug, publication state, attributes/content, category, collection and Brand links, media IDs, and relevant counts. Capture each related Variant's physical row id, documentId, product link, SKU, price, currency, stock, publication state, attributes, and media IDs. Also capture existing Category, Collection, Brand, and reservation state to prove those values are unchanged.

Include duplicate Product names, a candidate where `-1` is already occupied, a same-document draft/published pair, different-owner normalized collisions, an existing nonblank Product slug, and a draft with no usable name. Verify generated missing values follow deterministic numeric suffixes, existing values remain unchanged, draft-only values are not permanently reserved, only currently published Product values are initially reserved, and all non-slug data is preserved.

Cause a failure after Product backfill has begun and verify Product slug changes, Product reservations, and the Product marker roll back together. Confirm the Feature 009 v1 marker and its prior reservations stay intact. Retry the same code revision; confirm the Product pass completes. Restart once more and verify Product backfill is a no-op.

### Product lifecycle and public API

- Through supported Content Manager/Document Service operations, create a named draft, save without a slug, edit a slug manually, rename without changing slug, and verify a clone is a new owner. Confirm duplicate manual values conflict and generated duplicates receive the first free suffix.
- Publish an eligible Product explicitly. Confirm current Product slug resolves, then draft-edit and publish a new slug; old and new values resolve directly to the same current eligible Product with exact current `data.slug`.
- Verify draft-only values are not resolvable/reserved. Unpublish and confirm current/history keys return the generic 404 while keys remain reserved; republish and confirm availability returns.
- Publish a Product that has no eligible published Variant (where allowed by the established lifecycle) and confirm slug resolution still returns the same generic 404 as documentId detail until a Variant makes it eligible. Unpublishing the last eligible Variant hides current/history Product lookups; restoring eligibility restores them.
- Delete a Product and confirm current/history return generic 404 permanently and another Product cannot claim its reserved values.
- Compare `/products` and `/products/{documentId}` with `/products/by-slug/{slug}`. All return the same Product DTO with `documentId`, current `slug`, existing fields, category, variants, media, and optional Brand. Confirm by-slug rejects query parameters, malformed values return generic 400, valid unavailable/ineligible values return generic 404, and read/transaction failures return generic 503.
- Confirm the consumer can compare requested path slug with returned `data.slug` and issue one direct HTTP 301. Commerce does not redirect.

## Evidence boundaries

- PLAN checks: documentation review only; no tests or runtime commands.
- Codex IMPLEMENT: isolated unit and allowed non-runtime source checks only.
- Architect: independent static review of exact remote SHA; no tests.
- Owner: integration, migration/retained-data, non-unit contract, E2E, and runtime acceptance only after Architect static approval and required unit/source checks pass for the exact revision.
- Prior Feature 009 evidence may inform test selection but does not prove Product behavior. Its release gate #4 remains open; this feature does not close it.
