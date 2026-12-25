# Feature 010 Validation Guide — SEO-friendly Product URLs

This guide records Codex's permitted isolated implementation evidence and prepares later Owner validation. Owner procedures below are NOT RUN by Codex and remain gated on Architect static approval and passing exact-revision unit/source checks.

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

### Guarded terminal entry and database evidence

All data entry and observation for these scenarios must use a terminal. Do not enter test records through the admin UI. First verify the local Feature 007 procedures and environment identities without printing secret files. After Architect static approval and Owner approval of the exact implementation SHA, run from the repository root:

```bash
./scripts/commerce-validate-update.sh <full-architect-approved-sha>
docker compose --project-name commerce-validate --file compose.validate.yaml ps
```

The update command is the only supported VALIDATE package update path. It must complete successfully before any runtime check. The SQL inspection command below runs inside the existing PostgreSQL service and uses its container environment; it does not print or accept secret values:

```bash
docker compose --project-name commerce-validate --file compose.validate.yaml exec -T postgres sh -lc 'psql -XAt -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT id, document_id, to_jsonb(p)->>'locale' AS locale, name, to_jsonb(p)->>'slug' AS slug, published_at, to_jsonb(p) - 'slug' AS non_slug_product_row
FROM commerce_products AS p ORDER BY id;
SELECT id, document_id, product_id, sku, price_amount, currency, stock, published_at, to_jsonb(v) AS full_variant_row
FROM commerce_variants AS v ORDER BY id;
SELECT entity_type, slug_key, owner_document_id
FROM commerce_slug_reservations ORDER BY entity_type, slug_key;
SQL
```

Capture this output before and after upgrade into an Owner-only evidence directory outside Git. The first Product query also works before the Product column exists because `to_jsonb(p) - 'slug'` removes the key when present. Compare Product/Variant rows and all non-slug Product values, including physical/logical IDs, status, commercial fields, and relation columns. Inspect and compare affected media/collection relation tables from the same database using `information_schema` and `SELECT` output; retain the exact queried table names and output with the evidence. Never modify data to prepare the comparison.

For application-level relation evidence and lifecycle writes, stop the ordinary VALIDATE Strapi writer and start one Strapi console process against that same validated service/database. This keeps schema sync/backfill single-leader and lets the Owner issue Document Service operations from a terminal:

```bash
docker compose --project-name commerce-validate --file compose.validate.yaml stop strapi
docker compose --project-name commerce-validate --file compose.validate.yaml run --rm --no-deps --entrypoint node strapi node_modules/@strapi/strapi/bin/strapi.js console
```

At the Strapi REPL prompt, use `strapi` (the running instance) and the existing Document Service. For a synthetic category/product/variant lifecycle, use operations of this form; keep the created document IDs in the terminal output for subsequent calls:

```js
const category = await strapi.documents('plugin::commerce.category').create({ data: { name: 'F010 Synthetic Category', attributes: {} } });
await strapi.documents('plugin::commerce.category').publish({ documentId: category.documentId });
const product = await strapi.documents('plugin::commerce.product').create({ data: { name: 'F010 Synthetic Product', category: { set: [{ documentId: category.documentId }] }, attributes: {} } });
const variant = await strapi.documents('plugin::commerce.variant').create({ data: { product: { set: [{ documentId: product.documentId }] }, sku: 'F010-SYNTHETIC-001', attributes: {}, priceAmount: '10.00', currency: 'USD', stock: 1 } });
await strapi.documents('plugin::commerce.product').publish({ documentId: product.documentId });
```

The snippets use the supported Document Service; they do not bypass the mutation boundary. Use only a fresh synthetic catalog in the isolated validation environment. If any command is rejected by an existing required field, authorization, or Product/Variant guard, preserve the actual output and stop; do not bypass the guard or write directly to the database. After exiting the REPL, restart the ordinary guarded service with the Feature 007 `docker compose ... up --detach --wait` command before HTTP checks.

### Clean installation

Use only a known-empty isolated VALIDATE database, with no Product or existing catalog records. Do not clear, recreate, or remove any volume to make it empty. If the standard VALIDATE database already contains data, leave it intact and use the retained-catalog scenario below; do not claim clean-install evidence from it. Follow the Feature 007 first-activation procedure with `./scripts/commerce-validate-update.sh <full-architect-approved-sha>`, then start the guarded VALIDATE service with `docker compose --project-name commerce-validate --file compose.validate.yaml up --detach --wait`. Confirm the update output reports the requested full source SHA, the service is healthy, and `/api/commerce/catalog/categories` returns HTTP 200. Use the terminal SQL inspection above to confirm the new Product table and slug column are queryable and the Product table starts empty. Then use the terminal Strapi console and synthetic lifecycle above to create a fresh Product/Variant, confirm the generated Product slug and current by-slug response, and record exact response/status and source/environment identities. Do not use the admin UI or write directly to the database.

### Retained-data backfill

Start from a representative Feature 009-upgraded state with `catalog-slug-backfill-v1 = true` and no `catalog-product-slug-backfill-v1`. Capture Product draft/published physical row id, documentId, locale, name, slug, publication state, attributes/content, category, collection and Brand links, media IDs, and relevant counts. Capture each related Variant's physical row id, documentId, product link, SKU, price, currency, stock, publication state, attributes, and media IDs. Also capture existing Category, Collection, Brand, and reservation state to prove those values are unchanged.

Include duplicate Product names, a candidate where `-1` is already occupied, a same-document draft/published pair, different-owner normalized collisions, an existing nonblank Product slug, and a draft with no usable name. Verify generated missing values follow deterministic numeric suffixes, existing values remain unchanged, draft-only values are not permanently reserved, only currently published Product values are initially reserved, and all non-slug data is preserved.

Cause a failure after Product backfill has begun and verify Product slug changes, Product reservations, and the Product marker roll back together. Confirm the Feature 009 v1 marker and its prior reservations stay intact. Retry the same code revision; confirm the Product pass completes. Restart once more and verify Product backfill is a no-op.

### Product lifecycle and public API

- Through the terminal Strapi console and supported Document Service, verify the new Product draft receives `f010-synthetic-product` without a supplied slug. Create a second named draft producing the same UID and confirm it gets the first available numeric suffix. Create an incomplete draft with a category but no usable name and confirm it saves without a slug. Set an available manual slug, rename the Product without a slug edit, and confirm the explicit slug remains unchanged. Attempt a clone that inherits a currently or historically owned slug and confirm conflicting ownership is rejected; do not weaken the clone guard.
- Create two different Product drafts concurrently with the same explicit normalized slug using `Promise.allSettled` in the terminal. Confirm exactly one write succeeds and the other returns the slug validation conflict. Repeat with case variants. Draft-only values must not appear in the ledger.
- Publish an eligible Product explicitly. Confirm current Product slug resolves, then draft-edit and publish a new slug; old and new values resolve directly to the same current eligible Product with exact current `data.slug`.
- Verify draft-only values are not resolvable/reserved. Unpublish and confirm current/history keys return the generic 404 while keys remain reserved; republish and confirm availability returns.
- Publish a Product that has no eligible published Variant (where allowed by the established lifecycle) and confirm slug resolution still returns the same generic 404 as documentId detail until a Variant makes it eligible. Unpublishing the last eligible Variant hides current/history Product lookups; restoring eligibility restores them.
- Delete a Product and confirm current/history return generic 404 permanently and another Product cannot claim its reserved values.
- Compare `/products` and `/products/{documentId}` with `/products/by-slug/{slug}`. All return the same Product DTO with `documentId`, current `slug`, existing fields, category, variants, media, and optional Brand. Confirm by-slug rejects query parameters, malformed values return generic 400, valid unavailable/ineligible values return generic 404, and read/transaction failures return generic 503.
- Confirm the consumer can compare requested path slug with returned `data.slug` and issue one direct HTTP 301. Commerce does not redirect.

Run the public checks from a second terminal after the guarded Strapi service is healthy. Use `curl` with status output so expected 404 responses are distinguishable from command failure:

```bash
curl --silent --show-error --write-out '\nHTTP %{http_code}\n' 'http://127.0.0.1:13478/api/commerce/catalog/products/by-slug/f010-synthetic-product'
curl --silent --show-error --write-out '\nHTTP %{http_code}\n' 'http://127.0.0.1:13478/api/commerce/catalog/products/by-slug/f010-synthetic-product?unsupported=1'
curl --silent --show-error --write-out '\nHTTP %{http_code}\n' 'http://127.0.0.1:13478/api/commerce/catalog/products/<documentId>'
curl --silent --show-error --write-out '\nHTTP %{http_code}\n' 'http://127.0.0.1:13478/api/commerce/catalog/products?limit=100&offset=0'
```

Replace only `<documentId>` with the synthetic ID printed by the console. For historical lookup, use the previous published slug after a successful explicit slug change. For ineligible cases, unpublish the Product or its only eligible Variant through the terminal console and repeat the same current/history `curl`; expected behavior is generic 404. Restore eligibility through explicit Document Service publication and repeat. Query-string and malformed-path checks must produce generic 400; read failures must produce generic 503 without database details. Record actual response bodies/statuses; do not claim these checks complete until the Owner returns output.

## Evidence boundaries

- PLAN checks: documentation review only; no tests or runtime commands.
- Codex IMPLEMENT: isolated unit and allowed non-runtime source checks only.
- Architect: independent static review of exact remote SHA; no tests.
- Owner: integration, migration/retained-data, non-unit contract, E2E, and runtime acceptance only after Architect static approval and required unit/source checks pass for the exact revision.
- Prior Feature 009 evidence may inform test selection but does not prove Product behavior. Its release gate #4 remains open; this feature does not close it.

## IMPLEMENT source verification — Codex

Run only `npm run unit:compile`, the four targeted compiled unit files named above with `node --test`, `npm run typecheck`, `git diff --check`, and a static OpenAPI YAML parse/contract assertion. Do not use aggregate or runtime suites. Owner procedures in this guide are NOT RUN by Codex.

### Codex implementation evidence

- Implementation source SHA: `85403564ef3a874b4c412f42ca4eb9e230bee368`.
- Toolchain: Node.js `v22.23.4`; npm `10.9.9`.
- Inspected scripts: `unit:compile` is `tsc -p tests/unit/tsconfig.json`; `typecheck` is `tsc --noEmit`; `test:unit` compiles and runs every `tests/unit/dist/tests/unit/*.test.js`, so it was not run.
- `npm run unit:compile`: passed.
- Targeted `node --test` for `catalog-slug-reservation`, `catalog-slug-backfill`, `catalog-slug-mutation`, and `public-catalog`: 36 tests passed, 0 failed.
- `npm run typecheck`: passed.
- `git diff --check`: passed.
- Static OpenAPI YAML parse: all six repository OpenAPI contracts parsed; the four closed Product response schemas (Features 001, 008, 009, and 010) require a string slug capped at 255 characters; Features 003 and 005-category-hierarchy reference Feature 001 Product and define no local Product schema.
- T022 review: source, tasks, approved spec/plan/data model, and FR-001–FR-013 / SC-001–SC-007 coverage reviewed. Product behavior uses the existing generic mutation/reservation paths after adding Product to the shared entity mapping; no new mutation boundary or ledger was needed. Unit evidence is listed above. Owner retained-data, lifecycle, concurrency, and HTTP acceptance remains NOT RUN; Architect static review remains pending.
- The listed unit/source checks were rerun against implementation source SHA `85403564ef3a874b4c412f42ca4eb9e230bee368`; this records the exact code revision under review. The final delivery revision may add only its delivery evidence record.
